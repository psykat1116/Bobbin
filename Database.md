# Database

MongoDB, accessed through Mongoose 9. Schemas live in [src/lib/models](src/lib/models), reads and trusted writes in [src/lib/data](src/lib/data), and user-triggered writes in [src/lib/actions](src/lib/actions). For the wider architecture, see [Designdoc.md](Designdoc.md).

## 1. Overview

```mermaid
erDiagram
    USER ||--o{ THREAD : "writes"
    USER }o--o{ USER : "follows"
    USER }o--o{ THREAD : "likes"
    USER }o--o{ THREAD : "reposts"
    USER }o--o{ THREAD : "saves"
    THREAD }o--o{ USER : "mentions"
    USER }o--o{ COMMUNITY : "belongs to"
    USER }o--o{ COMMUNITY : "asks to join"
    USER ||--o{ COMMUNITY : "creates"
    COMMUNITY |o--o{ THREAD : "contains"
    THREAD |o--o{ THREAD : "has replies"
    THREAD |o--o{ THREAD : "is quoted by"
    THREAD |o--o{ UPLOAD : "shows"
    USER ||--o{ UPLOAD : "uploads"

    USER {
        ObjectId _id PK
        string id UK "Clerk user id"
        string username UK
        string name
        string image
        string bio
        boolean onboarded
        ObjectId[] threads FK "top-level only"
        Follow[] following "embedded"
        date activitySeenAt "later is unread"
        ObjectId[] communities FK
    }
    THREAD {
        ObjectId _id PK
        string text "may be empty with images"
        Image[] images "embedded, up to 4"
        ObjectId author FK
        ObjectId community FK "optional"
        string parentId FK "set on replies"
        ObjectId[] children FK "direct replies"
        Like[] likes "embedded"
        Repost[] reposts "embedded"
        Save[] saves "embedded, private"
        string[] topics "normalized, up to 10"
        ObjectId quoteOf FK "set on quotes"
        Mention[] mentions "embedded, up to 10"
        date createdAt
        date editedAt "set when edited"
    }
    COMMUNITY {
        ObjectId _id PK
        string id UK "Clerk organization id"
        string username UK
        string name
        string image
        string bio
        ObjectId createdBy FK
        ObjectId[] threads FK
        ObjectId[] members FK
        Request[] requests "embedded"
    }
    UPLOAD {
        ObjectId _id PK
        string key UK "UploadThing file key"
        string url
        string owner FK "Clerk user id"
        ObjectId thread FK "null until posted"
        date createdAt
    }
```

### Two kinds of id

Users and communities have two ids, and mixing them up is the easiest mistake to make here.

| Field | Looks like | Comes from | Used in |
|---|---|---|---|
| `_id` | `6b311c5098a0…` | MongoDB | Every reference between documents |
| `id` | `user_2ab…`, `org_2cd…` | Clerk | URLs, sessions and webhooks |

`Upload.owner` is the one reference that uses the Clerk id, because the upload callback only knows the session.

## 2. Collections

### `users`

Created when someone finishes onboarding, not when they sign up in Clerk. A signed-in person can therefore have no document yet.

| Field | Notes |
|---|---|
| `onboarded` | Until this is `true`, the person can read but not post, like or follow |
| `username` | Stored in lower case, unique |
| `threads` | Top-level threads only. Replies are found through `threads.author` |
| `following` | `{ user, createdAt }` for each person followed. The date feeds the activity list |

### `threads`

Threads and replies share one collection. A reply is a thread with a `parentId`, so it can be liked, edited, opened and replied to like any other.

| Field | Notes |
|---|---|
| `text` | At least 3 characters, unless the thread has images |
| `images` | `{ url, width, height }`. The size reserves space so the page doesn't jump |
| `likes` | `{ user, createdAt }`, at most one per person |
| `reposts` | The same. The date decides the place in the Following feed |
| `saves` | The same. Never sent to anyone but the person who saved it |
| `topics` | In lower case and without the `#`, found in the text when it is posted or edited |
| `quoteOf` | The quoted thread. It stays when that thread is deleted, so the card can say so |
| `mentions` | `{ user, username }`, with the username as it was written. People can rename themselves, and the link still works |
| `parentId` | A string, unlike the other references |
| `children` | Ids of direct replies, matching their `parentId` |

### `communities`

A copy of a Clerk organization, written by the Clerk webhook and by `ensureCommunity`, which copies a missing one when a member needs it. Clerk decides who is a member; `members` exists for display.

| Field | Notes |
|---|---|
| `requests` | `{ user, createdAt }` for each person waiting to be let in. Only stored here, Clerk doesn't know about them |

### `uploads`

One document per thread photo in storage. It proves who uploaded a file and records which thread uses it. Profile photos are not tracked here.

```mermaid
stateDiagram-v2
    [*] --> Unclaimed: signed upload callback
    Unclaimed --> Claimed: posted by its owner
    Claimed --> Unclaimed: post refused
    Claimed --> [*]: thread deleted, file removed
    note right of Unclaimed
        thread is null
    end note
```

## 3. How a conversation is stored

```mermaid
flowchart TD
    A["Thread A<br/>parentId: none<br/>children: B, C"]
    B["Reply B<br/>parentId: A<br/>children: D"]
    C["Reply C<br/>parentId: A"]
    D["Reply D<br/>parentId: B"]
    U["User<br/>threads: A"]

    U --> A
    A --> B
    A --> C
    B --> D
```

The link is stored on both sides. `children` lets a thread load its replies in order with one populate. `parentId` separates top-level threads from replies and lets a delete walk downwards.

## 4. Indexes

| Collection | Index | Purpose |
|---|---|---|
| all | `_id` | Default |
| `users` | `id`, unique | Looked up on almost every request, and allows one profile per account |
| `users` | `username`, unique | No duplicate usernames |
| `users` | `following.user` | Follower counts and "followed you" |
| `threads` | `parentId`, `createdAt` descending | Home feed, and collecting replies to delete |
| `threads` | `author`, `createdAt` descending | Following feed, Replies tab and activity |
| `threads` | `reposts.user` | Following feed and Reposts tab |
| `threads` | `mentions.user`, `createdAt` descending | Tagged tab and activity |
| `threads` | `createdAt` descending | Thread search and popular topics |
| `threads` | `topics`, `createdAt` descending | Topic pages |
| `threads` | `saves.user` | Saved page |
| `threads` | `quoteOf`, sparse | "Quoted your thread" in activity. Leaves out threads that aren't quotes |
| `communities` | `id`, unique | Community pages and webhooks |
| `communities` | `username`, unique | No duplicate handles |
| `uploads` | `key`, unique | One row per file |
| `uploads` | `thread` | Find a thread's files when deleting |

Mongoose creates these when the app connects. A unique index can't be built while duplicates exist, so check for them before adding another one.

Every feed query asks for one thread more than it shows. If it arrives, there is more to load.

People and communities are sorted by `_id`, which starts with the time it was created. They have no `createdAt` of their own.

**Not indexed:** search matches text anywhere in a name or thread, which an ordinary index can't speed up. Thread search walks the `createdAt` index and stops when it has enough, so common words are fast and rare ones are not. Atlas Search would be the next step. Deleting a thread also scans `users`, `communities` and `threads` for references to it, which is acceptable because deletes are rare.

## 5. Query patterns

| Screen | Query |
|---|---|
| For you | `threads` without a parent, newest 30, then 30 more at each step |
| Following | The same, with `author` in the viewer's `following`, merged with the threads those people reposted |
| Thread page | One thread by `_id`, with two levels of replies |
| Profile | User by `id` with `threads`, replies by `author`, and a follower count. Reposts by `reposts.user`, and the newest 50 mentions by `mentions.user` |
| Followers | Count `users` where `following.user` is this person |
| Topic page | `threads` by `topics`, newest 30, then 30 more at each step |
| Popular topics | Threads of the last 7 days, grouped by topic, sorted by number of authors |
| Saved | `threads` by `saves.user`, sorted by when they were saved |
| Unread count | The same sources as activity, but only counted, and only what is later than `activitySeenAt` |
| Mention suggestions | `username` or `name` starts with the typed text, first 5 |
| Community page | Community by `id` with `threads`, `members` and `requests` |
| Activity | Replies to, quotes of, likes on and reposts of the person's threads, mentions, new followers, and requests to join communities they created. Merged in code, newest 50 |
| Search | Case-insensitive match on `name` or `username`, newest 25. For threads, every word has to be in `text` |

### Writes

```mermaid
flowchart LR
    subgraph One["One document"]
        Like["Like, repost or save"] --> T1[("threads")]
        Follow["Follow or unfollow"] --> U1[("users")]
        Seen["Open activity"] --> U1
        Edit["Edit thread"] --> T1
        Profile["Edit profile"] --> U1
        Ask["Ask to join,<br/>decline"] --> C1[("communities")]
    end
    subgraph Many["Several documents"]
        Post["Post thread"] --> UP[("uploads")]
        Post --> T2[("threads")]
        Post --> C2[("communities")]
        Post --> U2[("users")]
        Reply["Reply"] --> UP
        Reply --> T2
        Approve["Approve a request"] --> C2
        Approve --> U2
        Del["Delete thread"] --> U2
        Del --> C2
        Del --> T2
        Del --> UP
    end
```

**Concurrency.** Likes, reposts, saves, follows and join requests put the check inside the update filter, so a double click can't add a second entry:

```js
Thread.updateOne(
  { _id: id, "likes.user": { $ne: viewerId } },
  { $push: { likes: { user: viewerId } } }
);
```

Claiming photos works the same way: only uploads with `thread: null` match, so one photo can't end up on two threads.

Submitting onboarding twice at once can't create two profiles either. The unique index on `users.id` refuses the second insert, and `updateUser` retries it as an update.

**Transactions are not used.** Writes across several documents are ordered so that an interruption leaves something harmless, such as an unlinked document, instead of a broken reference.

## 6. Design decisions

| Decision | Alternative | Why | Cost |
|---|---|---|---|
| Replies are threads | A `comments` collection | One model, card and set of actions at any depth | Feeds must filter out replies |
| Likes embedded in the thread | A `likes` collection | The count and "did I like this" arrive with the thread | Every like is loaded to show a number |
| Reposts embedded in the thread | A repost as its own thread | Nothing to copy or clean up, and the count arrives with the thread | The Following feed has to merge two queries |
| Saves embedded in the thread | A list on the person | Works like likes, and deleting a thread cleans up by itself | Has to be kept out of anything sent to others |
| Join requests embedded in the community | Their own collection | They arrive with the page that shows them, and there are few | Finding all requests by one person would need an index |
| Follows stored on the follower | On both people, or a `follows` collection | One write and nothing to fall out of step | Followers need a reverse lookup, so it is indexed |
| Replies linked in both directions | `parentId` only | Replies load in order through one populate | Two writes to keep in step |
| Uploads in their own collection | Only URLs on the thread | Ownership can be checked and files cleaned up | One more write per photo |
| Photo size stored | Measure in the browser | No layout shift while loading | The uploader's browser reports it, so it affects layout only |
| Community copied from Clerk | Ask Clerk each time | Fast pages, and threads can be joined to it | Can lag behind Clerk |

### Existing data

Fields added later (`likes`, `reposts`, `saves`, `mentions`, `topics`, `activitySeenAt`, `quoteOf`, `following`, `images`, `editedAt`, `requests`) need no migration. Mongoose supplies empty arrays for documents that lack them. Threads posted before topics existed get theirs when they are edited; until then a `#word` in them is plain text.

Define models with `defineModel` from `lib/models/define.ts`. Mongoose keeps models between hot reloads and silently drops fields they don't know, so in development `defineModel` replaces a model whose schema changed.

## 7. Scaling path

```mermaid
flowchart LR
    N["Now<br/>indexed, embedded arrays"] --> S2
    S2["Cursor pagination<br/>on createdAt"]
    S2 --> S3["Store likeCount and<br/>followerCount"]
    S3 --> S4["Move likes, reposts and follows<br/>to their own collections"]
    S4 --> S5["Prebuilt feeds<br/>per person"]
```

The arrays are the hard limit: MongoDB documents can't exceed 16 MB, and pages slow down long before that. Moving `likes`, `reposts`, `saves` and `following` to their own collections, with a unique index on the pair, removes it.

## 8. Known gaps

- **Unclaimed uploads stay forever.** If someone uploads photos but the post fails for good, the file remains. A scheduled job could delete `uploads` with `thread: null` older than a day.
- **Replaced profile photos stay in storage**, because they aren't tracked.
- **Deleted Clerk accounts keep their profile and threads**, because `user.deleted` isn't handled.
