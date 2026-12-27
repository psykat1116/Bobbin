/**
 * @file route.ts
 * @brief GET /api/people: suggestions while someone types a mention.
 */

import type { NextRequest } from "next/server";

import { suggestPeople } from "@/lib/data/user";
import { getViewerId } from "@/lib/session";

/**
 * @brief Finds people for the text after an "@".
 *
 * @param request Has what was typed so far in `?q=`.
 * @returns A JSON list of people, or status 401 when nobody is signed in.
 */
export async function GET(request: NextRequest) {
  if (!(await getViewerId())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const start = request.nextUrl.searchParams.get("q")?.trim().slice(0, 30);
  return Response.json(start ? await suggestPeople(start) : []);
}
