<img src="public/logo.png" alt="" width="72">

# Bobbin

A text-first social app: post a thought, add photos, reply in nested threads, follow people and gather in communities. Built with Next.js 16, React 19 and MongoDB.

![The public home page with the welcome banner and the latest threads](docs/home.png)

> A learning project. The idea comes from text-first apps such as Meta's Threads, but it is not affiliated with them.

## Features

- **Threads and replies:** post up to four photos with or without text, reply at any depth, edit for 15 minutes, delete your own.
- **Reposts and quotes:** pass a thread on to your followers, or quote it with your own words.
- **Mentions:** type `@` to get suggestions. The person is notified and finds the thread in their *Tagged* tab.
- **Topics:** write `#maps` to link a thread to everything else about maps. Popular topics of the week are suggested.
- **Saved threads:** a private reading list.
- **Likes and follows:** both update instantly and roll back if the server refuses.
- **Two feeds:** *For you* shows everyone, *Following* shows what the people you follow post and repost. Both load more as you scroll.
- **Activity:** replies, likes, reposts, quotes, mentions, new followers and join requests in one list, with a number on the link for what is unread.
- **Communities:** backed by Clerk organizations, with members and their own thread list. Anyone can ask to join, and an admin approves or declines.
- **Search:** find people and communities by name, and threads by what they say.
- **Link previews:** shared links show a title, text and picture on other sites (OpenGraph).
- **Light and dark themes:** follow the device or pick one from the top bar.
- **Responsive and accessible:** three columns on desktop, a tab bar on phones, keyboard support and reduced-motion support.

![Searching for people, with follow buttons and suggestions](docs/search.png)

## Tech stack

| Area                     | Choice                                                          |
| ------------------------ | --------------------------------------------------------------- |
| Framework                | Next.js 16 (App Router, Server Actions), React 19, TypeScript 6 |
| Styling                  | Tailwind CSS 4, Radix UI primitives, Lucide icons               |
| Accounts and communities | Clerk 7                                                         |
| Database                 | MongoDB with Mongoose 9                                         |
| Photo storage            | UploadThing 7                                                   |
| Forms and validation     | React Hook Form, Zod 4                                          |
| Package manager          | bun                                                             |

## How it fits together

```mermaid
flowchart LR
    Browser["Browser"]
    subgraph Next["Next.js app"]
        Pages["Pages<br/>(Server Components)"]
        Actions["Server Actions"]
        Hooks["Route handlers"]
    end
    Clerk["Clerk<br/>accounts, organizations"]
    Mongo[("MongoDB")]
    UT["UploadThing<br/>photo storage"]

    Browser -->|"reads"| Pages
    Browser -->|"writes"| Actions
    Browser -->|"uploads photos"| UT
    Pages --> Mongo
    Actions --> Mongo
    Hooks --> Mongo
    Pages -.->|"session"| Clerk
    Actions -.->|"session"| Clerk
    Clerk -->|"signed webhooks"| Hooks
    UT -->|"signed callbacks"| Hooks
```

More detail:

- [Designdoc.md](Designdoc.md): architecture, request flows, security model and the reasons behind them
- [Database.md](Database.md): collections, relationships, indexes and query patterns

## Getting started

### 1. Requirements

- [Node.js](https://nodejs.org) 20.9 or newer
- [bun](https://bun.sh)
- A [MongoDB](https://www.mongodb.com/atlas) database, local or on Atlas
- A [Clerk](https://clerk.com) application with **Organizations** enabled
- An [UploadThing](https://uploadthing.com) app

### 2. Install

```bash
git clone https://github.com/psykat1116/Thread.git
cd Thread
bun install
```

### 3. Configure

Create `.env.local` in the project root:

```bash
# Clerk: dashboard > API keys
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
CLERK_SECRET_KEY =
NEXT_PUBLIC_CLERK_SIGN_IN_URL = /sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL = /sign-up

# Clerk: dashboard > Webhooks > your endpoint > Signing secret
NEXT_CLERK_WEBHOOK_SECRET =

# MongoDB connection string, including the database name
MONGODB_URL =

# UploadThing: dashboard > API Keys > V7
UPLOADTHING_TOKEN =

# Optional: the public address, used in link previews. Not needed on Vercel
SITE_URL =
```

Never commit this file. It is already covered by `.gitignore`.

### 4. Run

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Connect communities (optional)

Communities are Clerk organizations. The app copies one the first time a member opens it or posts to it. Later changes, such as a new name, a removed member or a deletion, arrive by webhook, so Clerk has to be able to reach your app.

1. Expose your local server with a tunnel, or use your deployed URL.
2. In Clerk, add a webhook endpoint for `https://<your-domain>/api/webhook/clerk`.
3. Subscribe to `organization.created`, `organization.updated`, `organization.deleted`, `organizationMembership.created` and `organizationMembership.deleted`.
4. Copy the signing secret into `NEXT_CLERK_WEBHOOK_SECRET` and restart.

Without this, communities still work, but changes made in Clerk don't reach the app.

## Scripts

| Command               | What it does                            |
| --------------------- | --------------------------------------- |
| `bun run dev`       | Start the development server            |
| `bun run build`     | Create a production build               |
| `bun run start`     | Serve the production build              |
| `bun run lint`      | Run ESLint                              |
| `bun run typecheck` | Generate route types and run TypeScript |
| `bun run test:e2e` | Run the end-to-end tests |
| `bun run test:e2e:ui` | Run them in Playwright's interactive window |

## Testing

The end-to-end tests drive a real browser through the app with [Playwright](https://playwright.dev). They need Node.js 22 or newer, and the browser once:

```bash
bunx playwright install chromium
bun run test:e2e
```

The first run also downloads MongoDB. No keys are needed and nothing real is touched: the tests build a copy of the app in `.e2e/` and give it a temporary database and local stand-ins for Clerk and UploadThing. Real Clerk sign-in and real photo storage are therefore not covered.

To run part of the suite, name it: `bun run test:e2e photos` or `bun run test:e2e -g "deleting a thread"`. After a failure, `bunx playwright show-report` shows screenshots and a step-by-step trace. The app's own output is in `.e2e/server.log`; errors there are normal, because many tests cause them on purpose.

## Project structure

```text
e2e/                     End-to-end tests and the stand-ins they use
src/
├── app/
│   ├── (auth)/          Sign in, sign up, onboarding
│   ├── (root)/          Everything inside the main layout
│   └── api/             Clerk webhook, UploadThing, mention suggestions, unread count
├── Components/
│   ├── cards/           Threads, people, communities and their buttons
│   ├── forms/           Post, reply, profile and the photo picker
│   ├── shared/          Layout, navigation and common pieces
│   └── ui/              Buttons, inputs, dialogs, menus, tabs
├── Constant/            Navigation and tab definitions
├── lib/
│   ├── actions/         Server Actions: the only code browsers can call
│   ├── data/            Server-only reads and trusted writes
│   ├── models/          Mongoose schemas
│   ├── Validation/      Zod schemas shared by forms and actions
│   └── session.ts       Who is signed in
└── proxy.ts             Makes the Clerk session available
```

**Reading the code?** Every file starts with a comment that says what it is for, and every function, component and type has one too. They use Doxygen's tags (`@brief`, `@param`, `@returns`, `@throws`), so editors show them when you hover over a name.

**Adding a private page?** Call `await auth.protect()` or `requireOnboardedUser()` at the top. The proxy does not protect routes by itself.

## Deployment

The app runs anywhere Next.js does. On [Vercel](https://vercel.com):

1. Import the repository. Vercel detects bun from `bun.lock`.
2. Add every variable from step 3 to the project settings.
3. Allow your host to reach the database, which on Atlas means Network Access.
4. Point the Clerk webhook at the deployed URL.

## Troubleshooting

The server checks its configuration when it starts and prints anything missing under "Configuration problems".

| What you see                                      | What to do                                                                                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| "Photo uploads aren't set up" on the photo button | Set `UPLOADTHING_TOKEN` to the V7 token from UploadThing, not an older `sk_...` key, and restart.                            |
| "This page didn't load"                           | If the server log says "Can't reach MongoDB", check `MONGODB_URL` and the Atlas IP allow list, then press **Try again**. |
| "That community couldn't be loaded"               | Clerk couldn't be reached or doesn't know the organization. Check `CLERK_SECRET_KEY`; the server log has the reason.           |
| Community changes made in Clerk don't show up     | The webhook isn't arriving. Check the endpoint and its signing secret in Clerk.                                                  |
| Link previews have no picture | Other sites load it from `SITE_URL`. Set it to the public address, starting with `https://`, and build again. |
| Someone's photo shows as initials                 | The image's host isn't allowed. Add it to `src/lib/imageHosts.ts`.                                                             |
