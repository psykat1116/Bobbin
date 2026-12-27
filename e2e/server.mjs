/**
 * @file server.mjs
 * @brief Starts everything the tests need, using nothing real.
 *
 * - a copy of the app in .e2e/, built with a stand-in for Clerk. It is a copy
 *   so that the real app never contains a way around signing in.
 * - a temporary MongoDB
 * - a stand-in for UploadThing and for Clerk's organization API
 *
 * Nothing is read from .env.local.
 */

import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { openSync } from "node:fs";
import {
  appendFile,
  cp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

/** @brief The project folder. */
const ROOT = path.resolve(import.meta.dirname, "..");
/** @brief The test copy of the app. */
const COPY = path.join(ROOT, ".e2e");
/**
 * @brief Where the app's output goes. Many tests cause errors on purpose, so
 *   it stays out of the way.
 */
const LOG = path.join(COPY, "server.log");
/** @brief The Next.js command. */
const NEXT = path.join(ROOT, "node_modules/next/dist/bin/next");
/** @brief The app. Keep the ports in step with urls.ts. */
const APP_PORT = 3210;
/** @brief The same build, started without an upload token. */
const NO_UPLOADS_PORT = 3211;
/** @brief The stand-ins. */
const SERVICES_PORT = 3310;
/** @brief The temporary database. */
const MONGO_PORT = 27110;
/** @brief Address of the stand-ins. */
const SERVICES = `http://localhost:${SERVICES_PORT}`;
/** @brief Secret the stand-in for UploadThing signs with. Not a real key. */
const UPLOAD_KEY = "sk_live_e2e";

/** @brief Processes to end when the tests are over. */
const children = [];
/** @brief The temporary database, once it has started. */
let mongo;

/* ---------- The copy of the app ---------- */

/** @brief Copies the app and replaces Clerk in the copy. */
async function copyApp() {
  await rm(COPY, { recursive: true, force: true });
  await mkdir(COPY);
  for (const name of ["src", "public", "postcss.config.js", "tsconfig.json"]) {
    await cp(path.join(ROOT, name), path.join(COPY, name), { recursive: true });
  }
  await cp(path.join(ROOT, "e2e/clerk"), path.join(COPY, "clerk"), {
    recursive: true,
  });
  // Tailwind skips ignored folders, and .e2e is one
  await appendFile(path.join(COPY, "src/app/globals.css"), '\n@source "..";\n');
  await writeFile(
    path.join(COPY, "next.config.ts"),
    `import { IMAGE_HOSTS } from "./src/lib/imageHosts";
export default {
  serverExternalPackages: ["mongoose"],
  // \`bun run typecheck\` covers the types
  typescript: { ignoreBuildErrors: true },
  turbopack: {
    root: ${JSON.stringify(ROOT)},
    resolveAlias: {
      "@clerk/nextjs": "./clerk/client.tsx",
      "@clerk/nextjs/server": "./clerk/server.ts",
    },
  },
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      ...IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
      { protocol: "http", hostname: "localhost", port: "${SERVICES_PORT}" },
    ],
  },
};
`,
  );
}

/* ---------- Next.js ---------- */

/**
 * @brief Runs a Next.js command in the copy.
 *
 * @param args Arguments, for example `["build"]`.
 * @param env Extra environment variables.
 * @returns The process.
 */
function next(args, env = {}) {
  const log = openSync(LOG, "a");
  const child = spawn(process.execPath, [NEXT, ...args], {
    cwd: COPY,
    stdio: ["ignore", log, log],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      MONGODB_URL: `mongodb://127.0.0.1:${MONGO_PORT}/e2e`,
      NEXT_CLERK_WEBHOOK_SECRET: "whsec_ZTJlLXdlYmhvb2stc2VjcmV0",
      // Only here to keep the startup check quiet: Clerk is replaced
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "e2e",
      CLERK_SECRET_KEY: "e2e",
      E2E_SERVICES_URL: SERVICES,
      // Keep in step with urls.ts
      SITE_URL: "https://bobbin.example",
      ...env,
    },
  });
  children.push(child);
  return child;
}

/**
 * @brief Waits for a process to end.
 *
 * @param child The process.
 * @returns A promise that rejects when the process fails.
 */
const finished = (child) =>
  new Promise((resolve, reject) =>
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`next exited with ${code}`)),
    ),
  );

/* ---------- UploadThing and Clerk stand-ins ---------- */

/** @brief Clerk organizations by id, added by the tests. */
const organizations = new Map();
/** @brief Metadata the app sent for each upload, by file key. */
const uploads = new Map(); // key -> metadata sent by the app
/** @brief Uploaded files as `{ data, type }`, by file key. */
const files = new Map(); // key -> { data, type }
/** @brief Keys of the files the app asked to delete. */
const deletedFiles = [];
/** @brief How many files were uploaded. */
let uploadCount = 0;

/** @brief Reads the whole body of a request. */
async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

/**
 * @brief Finds the file inside a multipart upload that has a single part.
 *
 * @param contentType The request's content type, which names the boundary.
 * @param body The request's body.
 * @returns The file's bytes and type.
 */
function parseUpload(contentType, body) {
  const boundary = `--${/boundary=(.+)/.exec(contentType)[1]}`;
  const start = body.indexOf("\r\n\r\n") + 4;
  const headers = body.subarray(0, start).toString();
  return {
    data: body.subarray(start, body.lastIndexOf(`\r\n${boundary}`)),
    type: /Content-Type: (.+)\r\n/i.exec(headers)[1],
  };
}

/**
 * @brief Stores a file, then reports it to the app with a signature, like
 *   UploadThing does.
 *
 * @param key File key.
 * @param url Address the browser uploaded to.
 * @param request The upload.
 * @returns What UploadThing answers the browser.
 */
async function receiveUpload(key, url, request) {
  const file = parseUpload(
    request.headers["content-type"],
    await readBody(request),
  );
  files.set(key, file);
  uploadCount += 1;
  // The app registers the upload at the same moment the browser sends it
  for (let i = 0; i < 100 && !uploads.has(key); i++) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const { metadata, callbackSlug } = uploads.get(key);
  const fileUrl = `${SERVICES}/f/${key}`;
  const urls = { url: fileUrl, appUrl: fileUrl, ufsUrl: fileUrl };
  const payload = JSON.stringify({
    status: "uploaded",
    metadata,
    origin: SERVICES,
    file: {
      ...urls,
      key,
      name: url.searchParams.get("x-ut-file-name"),
      size: file.data.length,
      type: file.type,
      fileHash: "hash",
      customId: null,
    },
  });
  const signature = createHmac("sha256", UPLOAD_KEY).update(payload);
  await fetch(
    `http://localhost:${APP_PORT}/api/uploadthing?slug=${callbackSlug}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "uploadthing-hook": "callback",
        "x-uploadthing-signature": `hmac-sha256=${signature.digest("hex")}`,
      },
      body: payload,
    },
  );
  return { ...urls, fileHash: "hash", serverData: null };
}

/**
 * @brief Plays UploadThing and Clerk, and lets the tests control the database.
 */
const services = http.createServer(async (request, response) => {
  const url = new URL(request.url, SERVICES);
  const route = `${request.method} ${url.pathname}`;
  const key = decodeURIComponent(url.pathname.split("/").pop());
  for (const what of ["origin", "headers", "methods"]) {
    response.setHeader(`access-control-allow-${what}`, "*");
  }
  response.setHeader("access-control-expose-headers", "*");
  const json = (value, status = 200) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(value));
  };

  try {
    if (request.method === "OPTIONS" || request.method === "HEAD") {
      response.writeHead(200, { "x-ut-range-start": "0" });
      return response.end();
    }
    // Clerk: the tests add organizations and the app reads them
    if (url.pathname.startsWith("/organizations/")) {
      if (request.method === "PUT") {
        organizations.set(key, JSON.parse(await readBody(request)));
      }
      const organization = organizations.get(key);
      return organization ? json(organization) : json({}, 404);
    }
    // Controls for the tests
    if (route === "GET /state") return json({ deletedFiles, uploadCount });
    if (route === "POST /database/stop") {
      await mongo.stop({ doCleanup: false });
      return json({});
    }
    if (route === "POST /database/start") {
      if (mongo.state !== "running") await mongo.start(true);
      return json({});
    }
    // UploadThing
    if (route === "POST /route-metadata") {
      const upload = JSON.parse(await readBody(request));
      for (const fileKey of upload.fileKeys) uploads.set(fileKey, upload);
      return json({ ok: true });
    }
    if (route === "POST /callback-result") return json({ ok: true });
    if (route === "POST /v6/deleteFiles") {
      const { fileKeys } = JSON.parse(await readBody(request));
      deletedFiles.push(...fileKeys);
      return json({ success: true, deletedCount: fileKeys.length });
    }
    if (request.method === "PUT") {
      return json(await receiveUpload(key, url, request));
    }
    if (files.has(key)) {
      const { data, type } = files.get(key);
      response.writeHead(200, { "content-type": type });
      return response.end(data);
    }
    json({}, 404);
  } catch (error) {
    console.error(`Stand-in failed on ${route}:`, error);
    json({ error: String(error) }, 500);
  }
});

/* ---------- Start and stop ---------- */

/** @brief Whether stopping has begun. */
let stopping = false;
/**
 * @brief Ends everything that was started.
 *
 * @param code Exit code.
 */
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  services.close();
  await mongo?.stop();
  process.exit(code);
}
process.on("SIGTERM", () => stop());
process.on("SIGINT", () => stop());

try {
  await copyApp();
  services.listen(SERVICES_PORT);
  [mongo] = await Promise.all([
    MongoMemoryServer.create({ instance: { port: MONGO_PORT } }),
    finished(next(["build"])).catch(async (error) => {
      console.error(await readFile(LOG, "utf8"));
      throw error;
    }),
  ]);
  const token = { apiKey: UPLOAD_KEY, appId: "e2e", regions: ["sea1"] };
  next(["start", "-p", String(NO_UPLOADS_PORT)]);
  next(["start", "-p", String(APP_PORT)], {
    UPLOADTHING_TOKEN: Buffer.from(JSON.stringify(token)).toString("base64"),
    UPLOADTHING_INGEST_URL: SERVICES,
    UPLOADTHING_API_URL: SERVICES,
  });
} catch (error) {
  console.error(error);
  await stop(1);
}
