# Design document

How the app is built and why. For collections, indexes and queries, see [Database.md](Database.md). For setup, see the [README](README.md).

## 1. Goals

**The app should:**

- feel immediate: likes, reposts and follows respond at once, and pages arrive as HTML
- never trust the browser about who someone is
- stay small enough for one person to understand and run

**Out of scope for now:** ranked feeds, live updates, direct messages, moderation tools and very large audiences. [Section 9](#9-known-limits) lists where the current design stops working.

## 2. System overview

```mermaid
flowchart TB
    subgraph Client["Browser"]
        UI["Pages rendered as HTML"]
        Islands["Client components<br/>forms, buttons, dialogs"]
    end

    subgraph App["Next.js server"]
        Proxy["proxy.ts<br/>attaches the Clerk session"]
        RSC["Server Components<br/>app/(root), app/(auth)"]
        SA["Server Actions<br/>lib/actions"]
        UTR["/api/uploadthing"]
        PE["/api/people<br/>mention suggestions"]
        UN["/api/activity/unread"]
        WH["/api/webhook/clerk"]
        Session["session.ts<br/>who is signed in"]
        Data["lib/data<br/>server-only"]
        Models["Mongoose models"]
    end

    Clerk["Clerk"]
    Mongo[("MongoDB")]
    UT["UploadThing"]

    UI --> Proxy
    Islands --> Proxy
    Proxy --> RSC
    Proxy --> SA
    Proxy --> UTR
    Proxy --> PE
    PE --> Session
    PE --> Data
    Proxy --> UN
    UN --> Session
    UN --> Data
    RSC --> Session
    SA --> Session
    RSC --> Data
    SA --> Data
    SA --> Models
    UTR --> Data
    WH --> Data
    Session --> Data
    Data --> Models
    Models --> Mongo
    Session -.-> Clerk
    Clerk -->|"signed webhook"| WH
    UT -->|"signed callback"| UTR
    Islands -->|"file bytes"| UT
```

| Service | Owns | The app keeps |
|---|---|---|
| Clerk | Sign-in, sessions, organizations and membership | A profile per user and a copy of each organization |
| UploadThing | Photo files | The URL, size and owner of each thread photo |
| MongoDB | Profiles, threads, likes, reposts, mentions, follows, join requests | Everything |

## 3. Code layers

Each layer may only use the ones below it.

```mermaid
flowchart TD
    P["Pages and server components"] --> D
    C["Client components"] -->|"only way to write"| A["lib/actions<br/>public, untrusted input"]
    A --> G["guards.ts<br/>session and id checks"]
    A --> V["lib/Validation<br/>Zod schemas"]
    C --> V
    A --> D["lib/data<br/>import 'server-only'"]
    W["Webhook and upload handlers"] -->|"after signature check"| D
    D --> M["lib/models"]
    M --> DB[("MongoDB")]
```

The split between `actions` and `data` is the most important rule in the codebase. Every function exported from a `"use server"` file can be called by anyone with a POST request, even if no button uses it. So only functions a user is meant to call live there:

| Action | Who may call it |
|---|---|
| `createThread`, also for quotes | Onboarded users; in a community only as a current member |
| `addCommentToThread` | Onboarded users |
| `setThreadLiked`, `setThreadReposted`, `setThreadSaved` | Onboarded users |
| `editThread` | The author, within 15 minutes |
| `deleteThread` | The author |
| `updateUser` | The signed-in user, for their own profile |
| `setFollowing` | Onboarded users, for anyone but themselves |
| `markActivitySeen` | Onboarded users, for their own activity |
| `setJoinRequested` | Onboarded users who aren't members, for themselves |
| `answerJoinRequest` | Admins of the community, for someone who asked |

Everything else, such as deleting a community, lives in `lib/data`. Importing one of those files into a client component fails the build.

### Comments

Every file, function, component, type and constant has a comment in Doxygen's style, written as JSDoc so that editors understand it:

```ts
/**
 * @brief What it does, in one sentence.
 *
 * Why it works this way, or what to watch out for.
 *
 * @param id Which kind of id it is: Mongo _id or Clerk id.
 * @returns What comes back, including the null or error case.
 * @throws When it throws instead.
 */
```

Types are left out, because TypeScript already has them. Inside a function, a comment explains why, not what.

## 4. Key flows

### Reading the feed

```mermaid
sequenceDiagram
    actor U as Person
    participant P as proxy.ts
    participant H as Home page
    participant F as ThreadFeed
    participant DB as MongoDB

    U->>P: GET /?feed=following
    P->>H: request with session
    H-->>U: layout, tabs and skeleton
    H->>F: render inside Suspense
    F->>DB: who does this person follow?
    par
        F->>DB: newest 30 threads by those people
    and
        F->>DB: newest 30 reposts by those people
    end
    F->>F: merge, keep each thread once
    F->>DB: load those threads with authors, quotes and mentions
    F-->>U: feed streamed into the page
    U->>P: scrolls near the end: GET /?feed=following&show=60
```

A repost moves a thread to the time it was reposted. Scrolling asks for a longer list instead of the next page, so everything on screen stays current after a like, an edit or a deletion. The list stops at 600 threads.

### Liking a thread

```mermaid
sequenceDiagram
    actor U as Person
    participant B as LikeButton
    participant A as setThreadLiked
    participant DB as MongoDB

    U->>B: click
    B-->>U: heart fills immediately
    B->>A: threadId, liked = true
    A->>A: read user from session, check id format
    A->>DB: add like unless already present
    alt success
        A-->>B: refreshed page data
        B-->>U: count confirmed
    else failure
        A-->>B: error
        B-->>U: heart rolls back, "Try again"
    end
```

The button sends the state it wants, not "toggle". Repeated requests therefore can't leave it inverted. Reposts, follows and join requests work the same way.

### Mentioning someone

```mermaid
sequenceDiagram
    actor U as Person
    participant T as MentionTextarea
    participant P as /api/people
    participant A as createThread
    participant DB as MongoDB

    U->>T: types "@ma"
    T->>P: after a short pause, q = "ma"
    P->>P: check session
    P->>DB: up to 5 people whose name starts like this
    P-->>T: usernames, names, pictures
    U->>T: picks one and posts
    T->>A: plain text
    A->>DB: which of the usernames exist?
    A->>DB: store the thread with its mentions
```

The server finds the mentions in the text itself, at most 10 per thread. The suggestions only save typing. Editing a thread works them out again. Topics are found the same way, but need no lookup: `#Maps` is stored as `maps` and leads to `/topics/maps`.

### Unread activity

```mermaid
sequenceDiagram
    actor U as Person
    participant N as Navigation
    participant P as Activity page
    participant A as markActivitySeen
    participant DB as MongoDB

    loop after each navigation, on return to the tab, every minute
        N->>DB: /api/activity/unread: what is newer than activitySeenAt?
        DB-->>N: count
    end
    U->>P: opens Activity
    P->>DB: load activity and activitySeenAt
    P-->>U: list, with a dot on what is new
    P->>A: seen, as of when the page was opened
    A->>DB: raise activitySeenAt
    A-->>N: ask for the count again
```

The page marks itself as read only once it is on screen, so preloading a link never does. Anything that arrives while it loads stays unread.

### Posting with photos

```mermaid
sequenceDiagram
    actor U as Person
    participant F as Post form
    participant R as /api/uploadthing
    participant UT as UploadThing
    participant A as createThread
    participant DB as MongoDB

    U->>F: pick photos, press Post
    F->>R: request upload URLs
    R->>R: check session, type, size, count
    R-->>F: signed URLs
    F->>UT: file bytes
    UT->>R: signed callback, file key and user
    R->>DB: insert Upload with owner
    UT-->>F: file keys
    F->>A: text and file keys
    A->>DB: claim uploads owned by this user and unused
    alt every photo claimed
        A->>DB: create thread with stored URLs
        A-->>U: back to the feed
    else any photo refused
        A->>DB: release the claim
        A-->>F: "Those photos couldn't be attached"
    end
```

The browser sends only keys. The URL comes from the `Upload` row written by the signed callback, so nobody can attach an arbitrary link or someone else's file.

### Deleting a thread

```mermaid
flowchart TD
    Start(["Delete confirmed"]) --> Own{"Is this person<br/>the author?"}
    Own -- No --> Refuse["Return an error"]
    Own -- Yes --> Collect["Collect all replies, level by level"]
    Collect --> Unlink["Remove references from users,<br/>communities and the parent thread"]
    Unlink --> Delete["Delete the threads"]
    Delete --> Respond(["Refresh the page"])
    Delete -.->|"after the response"| Files["Delete files from UploadThing,<br/>then their Upload rows"]
```

References go first, so an interruption can leave an unreachable thread but never a link to a missing one. If file deletion fails, the `Upload` rows stay behind as a record of what still needs removing.

### Keeping communities in sync

Two paths lead to the same idempotent write, so repeated or out-of-order deliveries are harmless.

**On demand.** When a member opens their active community or posts to it and it isn't in MongoDB, or they aren't listed in it, the app copies it from Clerk.

```mermaid
flowchart LR
    A["Member opens or posts<br/>to their active community"] --> B{"Stored, with<br/>this member?"}
    B -- Yes --> E["Continue"]
    B -- No --> C["Ask Clerk for the organization<br/>and up to 100 members"]
    C --> D["Create or update<br/>the community"]
    D --> E
```

**By webhook.** Renames, removals and deletions made in Clerk arrive this way.

```mermaid
sequenceDiagram
    participant C as Clerk
    participant W as /api/webhook/clerk
    participant DB as MongoDB

    C->>W: organization event with signature
    W->>W: verify signature
    alt invalid
        W-->>C: 400
    else handled event
        W->>DB: update the community or its members
        W-->>C: 201
    else other event
        W-->>C: 200, ignored
    end
    Note over C,W: On a 500 response, Clerk retries later
```

### Asking to join a community

```mermaid
sequenceDiagram
    actor P as Person
    actor M as Admin
    participant A as Server Actions
    participant C as Clerk
    participant DB as MongoDB

    P->>A: setJoinRequested(community, true)
    A->>DB: add request unless member or already asked
    M->>A: answerJoinRequest(community, person, accept)
    A->>C: is the caller an admin?
    A->>DB: is the request still open?
    alt approved
        A->>C: add the person to the organization
        alt Clerk refuses, for example when it is full
            A-->>M: Clerk's reason, request stays open
        else added
            A->>DB: add member, remove request
        end
    else declined
        A->>DB: remove request
    end
```

Requests live in MongoDB, but membership is always decided in Clerk first. The webhook that follows repeats the same write, which is harmless. The person who created the community sees new requests in their activity, and every admin sees them on the community page.

## 5. Security model

```mermaid
flowchart LR
    Req["Server Action call"] --> S{"Signed in and<br/>onboarded?"}
    S -- No --> X["Rejected"]
    S -- Yes --> I{"Arguments the<br/>right shape?"}
    I -- No --> X
    I -- Yes --> O{"Allowed to touch<br/>this record?"}
    O -- No --> X
    O -- Yes --> W["Write"]
```

- **Identity comes from the session.** No action accepts "who I am" as an argument.
- **Checks sit next to the data.** `proxy.ts` only attaches the session. Pages, actions and handlers check access themselves, because path matching can drift from real routing.
- **Ids must be plain ids.** A strict pattern stops query objects such as `{"$ne": null}` from reaching MongoDB.
- **Search text is escaped** before it becomes a regular expression.
- **Community posting uses Clerk's active organization**, which Clerk sets only for members.
- **Image hosts are allow-listed** for profile photos. The list is in `lib/imageHosts.ts`, shared by `next.config.ts` and `Avatar`. `next/image` throws on unknown hosts, so `Avatar` shows initials instead.
- **Machine calls are signed.** Clerk webhooks and UploadThing callbacks are rejected without a valid signature.

## 6. Design decisions

| Decision | Alternative | Why | Cost |
|---|---|---|---|
| Server Components for reading | Client fetching from an API | Less JavaScript, no public read API, data arrives with the page | Every page is rendered per request |
| Server Actions for writing | REST or tRPC routes | Typed calls without a separate API layer | Each one is a public endpoint and must check access |
| `useOptimistic` for likes and follows | Wait for the server, or a client store | Instant feedback, and React handles the rollback | Refreshes the current page's data after each click |
| Refresh the whole app after a write | Refresh named paths | A thread shows up in feeds, profiles, communities and activity, and missing one leaves stale data | More work than strictly needed |
| Return expected errors, throw unexpected ones | Always throw | Production hides thrown messages, so "username is taken" would be lost | Two error paths in each form |
| Upload on submit | Upload when picked | Abandoned drafts leave no files behind | Posting takes longer with large photos |
| Clerk organizations as communities | Own membership system | Invitations, roles and switching come for free | Changes made in Clerk depend on webhooks, so they can lag |
| Feed tab in the URL | Client-side tabs | Back button, sharing and refresh work, and only one feed is loaded | A request per switch |
| Feed length in the URL | Cursor pages kept in the browser | Every thread on screen stays current, and going back returns to the same place | Each step loads the whole list again, so it stops at 600 |
| A reposted thread shows once | One entry per repost | Popular threads don't fill the feed | Only the latest reposter is named |
| Quotes outlive the quoted thread | Delete them too | The quote is someone else's own post | The card has to say that the thread was deleted |
| Mentions are resolved when posting | Look names up when showing | Links keep working after someone changes their username | The text still shows the old name |
| Unread is one date per person | A read flag per activity | Activity isn't stored, it is worked out from the data, so there is nothing to flag | Single entries can't be marked as read |
| Asking for the unread count every minute | A live connection | Works on any host without extra services | Up to a minute late, and one small request per open tab |
| Save is in the thread's menu | A fifth button below each thread | Five buttons with counts don't fit on small phones | One more click |
| Popular topics count people | Count threads | One person can't push a topic alone | |
| One picture for all link previews | A generated picture per page | Only the feed and topics are public, and a file always works | Previews differ only in title and text |
| Join requests in MongoDB | Clerk's own membership requests | Anyone can ask from the app, without verified email domains | Approving writes to two systems |
| 15-minute edit window | Edit forever | People can fix typos without rewriting what others replied to | Later mistakes need a new post |
| Deleting a thread deletes its replies | Keep replies as orphans | A reply has no page or context without its parent | Other people's replies are lost, so the dialog says so |

## 7. Interface design

**Principle:** the content is the interface. Threads sit in one quiet panel with dividers, and colour is reserved for actions and state.

```mermaid
flowchart LR
    subgraph Desktop["1280px and up"]
        direction LR
        L1["Labelled sidebar"] --- M1["Content, 672px max"] --- R1["Suggestions"]
    end
    subgraph Tablet["768px to 1279px"]
        direction LR
        L2["Icon sidebar"] --- M2["Content"] --- R2["Suggestions<br/>from 1024px"]
    end
    subgraph Phone["Below 768px"]
        direction TB
        M3["Content, edge to edge"] --- B3["Five-item tab bar"]
    end
```

Design tokens live in [src/app/globals.css](src/app/globals.css). Use the names, not hex values.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `background` | `#ffffff` | `#0a0a0c` | Page |
| `surface` | `#f6f6f9` | `#131317` | Panels and dialogs |
| `elevated` | `#ececf2` | `#1c1c22` | Inputs, hover and active states |
| `foreground` | `#16161b` | `#f4f4f6` | Text |
| `muted` | `#5a5a68` | `#a6a6b3` | Secondary text |
| `primary` | `#5a4be0` | `#877eff` | Main actions and links. Deeper in light mode to stay readable on white |
| `on-primary` | `#ffffff` | `#0d0a26` | Text on `primary` |
| `destructive` | `#b32424` | `#ff7070` | Deleting and errors |
| `like` | `#d81e54` | `#ff5c7f` | A liked heart |

**Light, dark and system.** Each token holds both colours through CSS `light-dark()`, so components never mention the theme. "System" is the default and needs no JavaScript. A choice of light or dark is kept in `localStorage`, and a small script in `<head>` applies it before the first paint, so pages don't flash. Clerk's forms use the same tokens.

**Rules the components follow:**

- Main controls are at least 44px tall. Compact buttons in lists are 36px.
- Icon-only buttons have a text label for screen readers, and focus is always visible.
- Dialogs and menus use Radix, which handles focus and keyboard behaviour.
- Animation is switched off when the system asks for reduced motion.
- Lists have a loading, an empty and an error state.
- Anything that isn't available is disabled and says why, never silently dead.

## 8. Failure behaviour

| What fails | What people see | What happens behind it |
|---|---|---|
| Database unreachable | "This page didn't load" after about 5 seconds, with navigation intact and a retry | `connectToDB` throws and logs what to check. "Try again" fetches the page again and reconnects |
| Like, repost, follow or join request | The button rolls back and says "Try again" | Nothing is stored |
| Clerk refuses a new member | The admin sees Clerk's reason | The request stays open |
| Photo upload | "Your photos didn't upload", with text and photos kept | A retry reuses photos that already uploaded |
| Webhook handler | A community change appears late | Clerk retries after a 500. A missing community is copied when a member needs it |
| Upload token missing or wrong | The photo button is disabled and says why | A warning is printed when the server starts |
| Profile photo on an unknown host | Initials | `Avatar` skips the image |
| File cleanup | Nothing | Logged, and the `Upload` rows remain |

## 9. Known limits

| Limit | When it matters | Likely next step |
|---|---|---|
| The feed stops at 600 threads and reloads all of them at each step | When people scroll far | Cursor pagination |
| *For you* is newest first | When there is more than people can read | A ranking step |
| Likes, reposts and follows are embedded arrays | Thousands per thread or per person | Separate collections, see [Database.md](Database.md#7-scaling-path) |
| Thread search reads threads one by one, newest first | Rare words among very many threads | Atlas Search |
| Shared thread links preview as the sign-in page | Threads need an account to open | Make single threads public |
| No live updates, only an unread count | When people expect instant notifications | Server-sent events or polling |
| No rate limiting | Before opening to the public | Limits per user in the actions |
| Tests replace Clerk and UploadThing with stand-ins | When either changes its behaviour | A small signed-in check against a Clerk test instance |
| Photos have no custom alt text | For screen reader users now | An alt text field in the picker |
| Deleting a Clerk account leaves the profile | When someone asks for deletion | Handle the `user.deleted` webhook |
