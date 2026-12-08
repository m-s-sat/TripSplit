# TripSplit

A collaborative planner for group trips. The group builds a multi-stop route together, logs shared expenses as they happen, sees live balances, and settles up at the end in the fewest possible payments.

People can join late or leave early. An expense is only split between the people who were on the trip when it happened, so the person who arrives on Day 4 never pays for Day 1 dinners.

| | |
| --- | --- |
| **Live app** | https://tripsplit.ms-sat.live (press **Try the live demo**) |
| **API health check** | https://tripsplit-api-c0ft.onrender.com/api/health |
| **Source code** | https://github.com/m-s-sat/TripSplit |
| **User guide** | [Markdown](docs/user-guide.md) and [PDF](docs/TripSplit-User-Guide.pdf) |

The API runs on Render's free plan, so the first request after a quiet spell can take up to a minute while it wakes up.

![TripSplit home page](docs/images/home.jpg)

## Contents

- [Try it](#try-it)
- [Screenshots](#screenshots)
- [Features](#features)
- [Extra features](#extra-features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [How a change travels through the system](#how-a-change-travels-through-the-system)
- [Backend](#backend)
- [Data model](#data-model)
- [API reference](#api-reference)
- [Realtime](#realtime)
- [The shared engine](#the-shared-engine)
- [How the hard parts work](#how-the-hard-parts-work)
- [Frontend](#frontend)
- [Security](#security)
- [Testing](#testing)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Deploy](#deploy)
- [Project structure](#project-structure)
- [Design decisions and limits](#design-decisions-and-limits)

## Try it

Open the app and press **Try the live demo**. You get a private copy of a finished six-day Rajasthan road trip with four friends: Riya, Karan (who leaves after Day 5), Neha (who joins on Day 4) and Aman. Use the name switcher to view the trip as each person. Open the trip in two browser tabs to watch changes arrive live. Demo trips are deleted automatically after 48 idle hours.

## Screenshots

| Trip overview | Adding an expense |
| --- | --- |
| ![Trip overview](docs/images/overview.jpg) | ![Adding an expense with a live split preview](docs/images/expense-add.jpg) |
| **Route planner** | **Balances and settling up** |
| ![Route planner with travel modes](docs/images/route.jpg) | ![Balances and the settle up plan](docs/images/balances.jpg) |
| **Trip report** | **People** |
| ![Trip report with charts](docs/images/report.jpg) | ![People and when they are on the trip](docs/images/people.jpg) |

| On a phone: overview | Adding an expense | Balances |
| --- | --- | --- |
| ![Overview on a phone](docs/images/phone-overview.jpg) | ![Adding an expense on a phone](docs/images/phone-expense.jpg) | ![Balances on a phone](docs/images/phone-balances.jpg) |

## Features

| Area | What you can do |
| --- | --- |
| Route | Add stops anywhere in the route, reorder them, pick a travel mode for each leg, see distance and travel time per leg, get timing warnings, and get a shorter stop order suggested |
| People | Join with a six-letter code from any day, set a leaving day, rejoin later, add friends who are not on the app, claim a spot someone added for you, and manage admins |
| Expenses | Split equally, by shares or by exact amounts, exclude people, mark fixed bookings that include anyone, tag a stop, and see each person's share live before saving. Deleting can be undone |
| Balances | Live net balance per person, a day slider that replays balances at the end of any day, and payments recorded by UPI or cash |
| Settlement | The minimum number of payments to settle everyone, with a one-tap UPI payment link when the payee has saved a UPI ID |
| Report | Totals, average per day, spend by category, spend per day, who paid what, and a summary to paste in the group chat |
| Live editing | Every change reaches everyone in the trip within a moment, with presence showing who is online and a clear message when two people edit the same thing |
| Closing | Admins close a finished trip to lock it, and can reopen it |
| Devices | Phone layout with a bottom bar, laptop layout with a sidebar, wide two-column layout on large screens |

## Extra features

Section 4 of the brief is the base. Everything below goes beyond it, and all of it works on the live site.

| Extra | What it adds |
| --- | --- |
| Real-time sync | Changes reach everyone in the trip within a moment over Socket.io, with faces showing who is online. The brief's minimum is refresh-based sync |
| Pre-filled live demo | A private copy of the sample Rajasthan trip for every visitor, with a switcher to view it as each of the four friends |
| Split by shares | Besides equal and exact amounts, someone can take two or more shares of an expense |
| Live split preview | Each person's share is shown before the expense is saved, worked out by the same engine the server uses |
| Balance replay | A day slider shows everyone's balance as it stood at the end of any trip day |
| Proven minimum settlement | An exact search finds the fewest payments for groups of up to 18, and the report compares it with the number of separate debts |
| UPI payments | A Pay with UPI button opens the payer's UPI app with the amount filled in, and payments by UPI or cash are recorded |
| Shortest stop order | Suggests a shorter order for the middle stops and shows how many km it saves |
| Travel estimates | Distance and travel time for every leg, and a suggested mode until someone picks one |
| Timing warnings | Flags a stop you would reach before leaving the previous one, or a gap shorter than the usual travel time |
| Same place detection | Marks stops that are the same place, such as a round trip that ends where it started |
| Spent here | The total spent at each stop on the route |
| Expenses that need a look | Flags an expense that cannot be split as entered, with the reason |
| Undo | A deleted expense can be restored from the message that appears |
| Safe simultaneous editing | A stale edit is stopped with a clear message instead of overwriting, and a retried request never charges anyone twice |
| Leave and rejoin | A person can leave and come back, and is charged only for the days they were there |
| People not on the app | Add friends who have not joined yet, log costs for them, and let them claim their spot later |
| Activity feed | Every change made by anyone, as it happens |
| Search and filters | Find expenses by name or note, by category, or only those that involve you |
| Group chat summary | Copies the totals and who pays whom as text |
| Close and reopen | Admins lock a finished trip and can reopen it |
| Currencies and time zones | Nine currencies, including yen with no decimals, and trip days counted in the trip's own time zone |
| Laptop and desktop layouts | A sidebar on laptops and two columns on wide screens, alongside the phone layout |
| User guide | A step by step guide with screenshots, in Markdown and PDF |

## Tech stack

| Package | Stack |
| --- | --- |
| `shared` | TypeScript, zod schemas, the split and settlement engine, route maths, `fractional-indexing`, Vitest |
| `backend` | Node 20.12+, Express 5, Drizzle ORM, Postgres through `pg` or embedded PGlite, Socket.io 4, JWT guest sessions, helmet, express-rate-limit, esbuild, Vitest and Supertest |
| `client` | Next.js 16 App Router, React 19, Tailwind CSS 4, TanStack Query 5, Socket.io client, lucide icons |

The repository is an npm workspaces monorepo. TypeScript runs in strict mode in all three packages and the code base has no `any` types.

**Open-source libraries.** Every library named above is an open-source dependency, declared with its version in each package's `package.json`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js pages and components]
    RQ[TanStack Query cache]
    SE1[shared engine]
    SC[Socket.io client]
    UI --> RQ
    UI --> SE1
  end

  subgraph API[Express API]
    MW[Middleware: helmet, CORS, JSON, auth, rate limits]
    R[Routes]
    C[Controllers]
    S[Services]
    SE2[shared engine]
    HUB[Realtime hub]
    MW --> R --> C --> S
    S --> SE2
    C --> HUB
  end

  DB[(Postgres on Neon or PGlite)]

  RQ -- HTTPS JSON --> MW
  SC <-- WebSocket --> HUB
  S --> DB
```

Three packages make up the app:

- **`shared`** holds everything both sides must agree on: types, zod request schemas, money handling, the split engine, the ledger, debt simplification, route maths, time zone helpers and the demo data. The server uses it to compute the truth. The browser uses the same code for instant previews, so a preview can never disagree with what the server saves.
- **`backend`** is an Express API layered as routes, controllers and services. Every change runs in a database transaction, writes an activity entry, tells the realtime hub, and returns the full updated trip.
- **`client`** is a Next.js app that renders entirely in the browser after the first load. It keeps one cached snapshot per trip and replaces it with the snapshot each change returns.

## How a change travels through the system

```mermaid
sequenceDiagram
  participant A as Riya's browser
  participant API as Express API
  participant DB as Database
  participant HUB as Realtime hub
  participant B as Aman's browser

  A->>API: POST /api/trips/:id/expenses (Bearer token)
  API->>API: authenticate, rate limit, validate with zod
  API->>DB: check membership and that the trip is open
  API->>DB: transaction: insert expense, participants, activity
  API->>HUB: trip changed (type, actor)
  HUB-->>B: trip:changed to room trip:<id>
  API->>DB: load trip, compute ledger and plan
  API-->>A: 201 with the full TripSnapshot
  A->>A: replace cached snapshot
  B->>B: wait 120 ms, show "Riya just made a change"
  B->>API: GET /api/trips/:id
  API-->>B: TripSnapshot
```

Socket events never carry trip contents. They only say that something changed, or who is online, and each browser fetches the snapshot through the normal HTTP route, which runs the same membership check as every other request. This keeps authorisation in one place, and a missed event can never leave a browser with stale data: on reconnect the browser watches the trip again and refetches.

## Backend

### Layers

| Layer | Folder | Job |
| --- | --- | --- |
| Entry | `index.ts`, `server.ts` | Loads `.env` when present, reads config, opens the database, runs migrations, starts HTTP and Socket.io, schedules demo cleanup, shuts down cleanly on SIGINT and SIGTERM |
| App | `app.ts` | Builds the Express app and its middleware |
| Container | `container.ts` | Creates every service and controller once and wires their dependencies by constructor injection |
| Routes | `routes/` | Map URLs to controller methods. No logic |
| Controllers | `controllers/` | Read the user and route params, validate the body with the shared zod schema, call one service method, and send the result |
| Services | `services/` | Business rules, permission checks, transactions, optimistic locking and activity logging |
| Core | `core/` | Token service, auth middleware, error classes, the error handler and the validation helper |
| Database | `db/` | Drizzle schema, the database client for Postgres or PGlite, the migrator and database error helpers |
| Mappers | `mappers/dto.ts` | Turn database rows into the DTOs defined in `shared` |
| Realtime | `realtime/hub.ts` | Socket.io server, trip rooms and presence |

Controllers extend `Controller`, which provides `userId(req)`, `param(req, name)` with a length check, and `send`. Trip controllers extend `TripScopedController`, whose `sendChange` publishes the change and responds with the new snapshot in one step.

### Services

| Service | Responsibility |
| --- | --- |
| `AccessService` | Finds the caller's membership in a trip and enforces three levels: member, editable (trip is open) and admin |
| `AuthService` | Creates guest users, reads and updates the profile (name and UPI ID) |
| `TripService` | Lists my trips, creates a trip with its start and end stops, edits details, closes and reopens |
| `InviteService` | Join preview by code, joining as a new person, and claiming a spot someone added |
| `MemberService` | Adds people who are not on the app, changes join and leave days, rejoin, roles |
| `RouteService` | Stops, moves, reordering, legs and order key rebalancing |
| `ExpenseService` | Create (idempotent), update with version check, soft delete and restore |
| `TransferService` | Records and removes payments between people |
| `SnapshotService` | Loads a whole trip in parallel queries and builds the snapshot, report and summary with the shared engine |
| `ActivityService` | Writes human readable activity entries |
| `TripChangePublisher` | Notifies the hub and builds the response snapshot |
| `DemoService` | Seeds a private demo trip with four users and their tokens, and deletes idle demo trips |

### Middleware

Applied in this order:

1. `trust proxy` so rate limits see the real client address behind Render's proxy.
2. `helmet` for security headers, and `x-powered-by` removed.
3. CORS limited to `CORS_ORIGINS`, with preflight responses cached for 10 minutes.
4. JSON bodies up to 200 kB.
5. `authenticate`, which reads a Bearer token if present and sets `req.userId`.
6. Rate limits: 40 requests per 10 minutes on `/api/auth`, 20 per 10 minutes on `/api/demo`, and 600 per minute on the rest of `/api`.
7. The routes, then a JSON 404 handler and the error handler.

### Snapshots

Every trip read and every change returns one `TripSnapshot`:

| Field | Contents |
| --- | --- |
| `trip` | Name, start and end, dates, currency, time zone, join code, status, version |
| `me` | My member ID and role |
| `members` | Each person with their active periods, colour, role, UPI ID and whether they use the app |
| `stops`, `legs` | The route in order and the travel mode of each leg |
| `expenses` | Each expense with its participants, resolved shares, and a review flag with a reason |
| `transfers` | Payments already made |
| `activity` | The latest 60 changes |
| `ledger` | Paid, share, sent, received and net for each person |
| `plan`, `settled` | The settle up payments and whether everyone is square |
| `totalMinor` | Total spent |

Returning the whole trip keeps the client simple: it never merges partial updates, and balances are always computed by the server from the stored data.

### Database and migrations

- With `DATABASE_URL` set, the API uses a `pg` pool of up to 8 connections. Without it, it uses PGlite, which is Postgres compiled to WebAssembly, stored in `backend/.data/pglite` or held in memory with `PGLITE_DIR=memory`.
- SQL migrations live in `backend/drizzle` and are generated by `drizzle-kit`. A small migrator applies the ones not yet recorded in the `__migrations` table, each in its own transaction. On Postgres it holds `pg_advisory_lock` while migrating, so two instances starting together cannot both migrate. Use the direct connection string, not the pooled one, because the lock needs a session.
- The production build is a single esbuild bundle at `backend/dist/index.js`, with the shared package bundled in and npm dependencies left external.

### Errors

Every error response has the same shape:

```json
{ "error": { "code": "VALIDATION", "message": "Give the trip a name", "fields": { "name": "Give the trip a name" } } }
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `BAD_REQUEST`, `VALIDATION` | Invalid JSON, bad parameters, or a body that fails its zod schema. `fields` maps each field to its message |
| 401 | `UNAUTHORIZED` | No token, an invalid token, or the user no longer exists |
| 403 | `FORBIDDEN` | Not a member of the trip, or the action needs an admin |
| 404 | `NOT_FOUND` | The trip, person, stop or expense does not exist |
| 409 | `CONFLICT` | Someone else changed the same thing first, or a name was already claimed |
| 413 | `BAD_REQUEST` | Body larger than 200 kB |
| 423 | `LOCKED` | The trip is closed |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL` | Anything unexpected. Details are logged, never sent |

## Data model

```mermaid
erDiagram
  users ||--o{ members : "is"
  trips ||--o{ members : "has"
  members ||--o{ member_periods : "active during"
  trips ||--o{ stops : "has"
  trips ||--o{ legs : "has"
  stops ||--o{ legs : "from or to"
  trips ||--o{ expenses : "has"
  members ||--o{ expenses : "paid"
  stops |o--o{ expenses : "tagged"
  expenses ||--o{ expense_participants : "split with"
  members ||--o{ expense_participants : "takes part"
  trips ||--o{ transfers : "has"
  members ||--o{ transfers : "sends or receives"
  trips ||--o{ activity : "logs"

  users {
    text id PK
    text name
    text upi_id
    boolean is_demo
  }
  trips {
    text id PK
    text name
    date start_date
    date end_date
    text currency
    text timezone
    text join_code UK
    text status
    int version
  }
  members {
    text id PK
    text trip_id FK
    text user_id FK
    text display_name
    text role
    text color
    int version
  }
  member_periods {
    text id PK
    text member_id FK
    timestamptz active_from
    timestamptz active_until
  }
  stops {
    text id PK
    text trip_id FK
    text name
    float lat
    float lng
    text order_key
    text pinned
    timestamptz arrive_at
    timestamptz depart_at
    timestamptz deleted_at
    int version
  }
  legs {
    text id PK
    text from_stop_id FK
    text to_stop_id FK
    text mode
    int version
  }
  expenses {
    text id PK
    text trip_id FK
    bigint amount_minor
    text category
    timestamptz occurred_at
    text paid_by_member_id FK
    text split_type
    text scope
    boolean is_fixed
    text stop_id FK
    timestamptz deleted_at
    int version
  }
  expense_participants {
    text expense_id PK
    text member_id PK
    text kind
    bigint exact_minor
    int weight
  }
  transfers {
    text id PK
    text from_member_id FK
    text to_member_id FK
    bigint amount_minor
    text method
    timestamptz paid_at
    timestamptz deleted_at
  }
  activity {
    text id PK
    text actor_member_id FK
    text type
    text message
    timestamptz created_at
  }
```

Notes on the model:

- **Money** is stored as whole minor units (paise, cents) in `bigint` columns, so there are no floating point errors. Each currency knows its number of decimals, and yen has none.
- **Members and users are separate.** A member belongs to one trip. `user_id` is empty for someone added by the group who is not on the app, and is filled in when that person claims their spot. A unique index on `(trip_id, user_id)` stops one user joining a trip twice.
- **Member periods** let one person have several stretches on a trip, such as leaving on Day 3 and rejoining on Day 5. An empty `active_until` means until the end.
- **Participants** have a `kind`: `SELECTED` for a custom split, `EXCLUDED` to leave someone out of an everyone split, and `FORCED_IN` to charge someone who was not on the trip at the time. `weight` holds shares, and `exact_minor` holds exact amounts.
- **Soft deletes** on stops, expenses and transfers (`deleted_at`) make Undo possible and keep history intact.
- **Version columns** count edits. Edits to trips, stops and expenses must send the version they started from.
- **Order keys** on stops are fractional index strings, described below.
- **Indexes** cover the join code (unique), each trip's expenses by time, activity by time, and demo trips by last update for cleanup.

## API reference

All routes are under `/api`. Everything except `health`, `auth/guest`, `demo/start` and the join preview needs `Authorization: Bearer <token>`. Every trip route checks that the caller is a member of that trip.

| Method | Path | Who | Returns |
| --- | --- | --- | --- |
| GET | `/health` | Anyone | `{ ok: true, time }`, used by the Render health check |
| POST | `/auth/guest` | Anyone | A new user and a token |
| GET | `/me` | Signed in | My profile |
| PATCH | `/me` | Signed in | Update my name or UPI ID |
| POST | `/demo/start` | Anyone | A new demo trip with four personas and their tokens |
| GET | `/trips` | Signed in | My trips with totals and my balance |
| POST | `/trips` | Signed in | Create a trip. Returns its snapshot |
| GET | `/trips/:tripId` | Member | Trip snapshot |
| PATCH | `/trips/:tripId` | Admin | Edit trip details (versioned) |
| POST | `/trips/:tripId/close` | Admin | Close and lock the trip |
| POST | `/trips/:tripId/reopen` | Admin | Reopen the trip |
| GET | `/trips/:tripId/report` | Member | Totals, categories, days, plan and debt counts |
| GET | `/join/:code` | Anyone | Trip preview and the people who can be claimed |
| POST | `/join/:code` | Signed in | Join as a new person or claim a spot |
| POST | `/trips/:tripId/members` | Member | Add someone who is not on the app |
| PATCH | `/trips/:tripId/members/:memberId` | Self or admin | Name, join and leave days, role |
| POST | `/trips/:tripId/members/:memberId/rejoin` | Self or admin | Start a new active period |
| POST | `/trips/:tripId/stops` | Member | Add a stop between two stops |
| PATCH | `/trips/:tripId/stops/:stopId` | Member | Edit a stop (versioned) |
| POST | `/trips/:tripId/stops/:stopId/move` | Member | Move a stop between two others |
| DELETE | `/trips/:tripId/stops/:stopId` | Member | Remove a stop (not the start or end) |
| PUT | `/trips/:tripId/route/order` | Member | Apply a full order for the middle stops |
| PUT | `/trips/:tripId/legs` | Member | Set the travel mode of a leg |
| POST | `/trips/:tripId/expenses` | Member | Add an expense. Idempotent on the client generated ID |
| PATCH | `/trips/:tripId/expenses/:expenseId` | Member | Edit an expense (versioned) |
| DELETE | `/trips/:tripId/expenses/:expenseId` | Member | Soft delete |
| POST | `/trips/:tripId/expenses/:expenseId/restore` | Member | Undo a delete |
| POST | `/trips/:tripId/transfers` | Member | Record a payment |
| DELETE | `/trips/:tripId/transfers/:transferId` | Member | Remove a payment |

Every route that changes a trip returns the new `TripSnapshot`. While a trip is closed, joining and every change to people, stops, expenses and payments is refused with `423 LOCKED`.

## Realtime

Socket.io runs on the same port as the API. The client sends its JWT in the handshake (`auth.token`), and connections without a valid token are refused.

| Direction | Event | Payload | Meaning |
| --- | --- | --- | --- |
| Client to server | `trip:watch` | `tripId`, ack | Join the trip's room. The server checks membership first and replies `{ ok, error? }` |
| Client to server | `trip:unwatch` | `tripId` | Leave the room |
| Server to client | `trip:changed` | `{ tripId, type, actorMemberId, at }` | Something changed. `type` is one of 21 activity types such as `EXPENSE_ADDED` |
| Server to client | `presence` | `{ tripId, memberIds }` | Who has the trip open right now |

- Each trip has a room named `trip:<id>`.
- Presence counts connections per member, so a person with two tabs open stays online until both close.
- The client waits 120 ms after a `trip:changed` event before refetching, so a burst of changes causes one request. It shows "Name just made a change" only for other people's changes.
- When the connection drops, a Reconnecting label appears. On reconnect the client watches the trip again and refetches.
- Event names and payloads are typed once in `shared/src/realtime.ts` and used by both the server and the client.

## The shared engine

| Module | What it does |
| --- | --- |
| `money.ts` | Supported currencies and decimals, parsing typed amounts to minor units, formatting |
| `split.ts` | Equal split and weighted split in whole minor units |
| `eligibility.ts` | `ActivityIndex`: who was on the trip at a given instant |
| `expense.ts` | `resolveExpense`: turns an expense and its participants into exact shares, or a reason it needs review |
| `ledger.ts` | Balances for every person, the balance timeline for replay, and the count of debts between pairs |
| `settle.ts` | The minimum payment plan |
| `dsu.ts` | Disjoint set union used by settlement and place grouping |
| `route.ts` | Order keys, legs, distances, travel times, mode suggestions, stop order optimisation, place grouping and timing warnings |
| `report.ts` | Totals, average per day, spend by category and by day |
| `time.ts` | Trip days in the trip's own time zone, without a date library |
| `schemas.ts` | zod schemas for every request body, used by the server to validate and by the client forms |
| `types.ts`, `realtime.ts` | DTOs, enums, error codes and socket event types |
| `demo.ts` | The demo trip data |
| `hash.ts` | A small stable hash and ID comparison for deterministic results |

## How the hard parts work

### Splitting money fairly to the paisa

Amounts are whole minor units. An equal split gives everyone the floor of the total divided by the number of people, then hands out the leftover units one each. The order for the leftovers comes from a hash of the expense ID and the member ID, so the same expense always rounds the same way on the server and in the browser, and the extra paisa does not always land on the same person. Splits by shares use the largest remainder method with the same tie break. Exact splits must add up to the total, or the expense is flagged.

### Late joiners and early leavers

Each member has one or more active periods. `ActivityIndex` keeps each member's periods sorted, and binary search answers "was this person on the trip at this instant" in O(log p). For each expense:

| Expense setup | Who shares it |
| --- | --- |
| Everyone there | Everyone active at that instant, minus anyone excluded, plus anyone forced in |
| Choose people | The selected people who were active, plus anyone forced in. Selected people who were away are dropped, and the expense is flagged so someone checks it |
| Booked for exactly these people | The selected people, whatever their dates |
| Exact amounts | The amounts as typed. Flagged if they do not add up, or if someone listed was away |

Expense times are clamped to the trip window, so a hotel booked a week before the trip is split between the people who start the trip. Days are counted in the trip's own time zone.

### Balances and replay

For each person, `net = paid - share + sent - received`, and the nets always add up to zero. For the day slider, `buildTimeline` sorts every expense and payment by time and stores the running balances after each event. `balancesAt` finds the last event before the end of the chosen day by binary search, so moving the slider costs O(log n) and makes no network call.

### Fewest payments to settle

Finding the true minimum number of payments is NP-hard. TripSplit solves it exactly for real groups and falls back gracefully:

1. A disjoint set union groups people who are linked by expenses or payments into clusters. Clusters whose balances net to zero are settled separately.
2. Any pair whose balances cancel exactly settles in one payment.
3. For up to 18 remaining people, a bitmask dynamic program finds the largest number of groups that each sum to zero. A group of k people needs k - 1 payments, so more groups means fewer payments, and this gives the proven minimum. Each group is then settled largest debtor to largest creditor.
4. Larger clusters use a greedy largest-debtor to largest-creditor match.

The report compares the plan with the number of debts between pairs of people (for example "instead of 6 separate debts, everyone settles with 3 payments") and shows **Proven minimum** when the exact method was used.

### Shortest stop order

With the start and end fixed, the middle stops are ordered by Held-Karp dynamic programming in O(2^m m^2) for up to 12 middle stops, and by nearest neighbour followed by 2-opt beyond that. Distances use the haversine formula times a road factor of 1.25. A suggestion is shown only when it is actually shorter than the current order.

### Travel modes, times and warnings

A leg without a chosen mode gets a suggestion from its distance: walk under 2 km, car under 40 km, train under 400 km, and flight beyond. Travel time is distance over a typical speed for the mode plus a fixed overhead (for example 20 minutes for trains and 2 hours for flights). The route warns when you would arrive before leaving the previous stop, or when the time between stops is under 80 percent of the usual travel time.

### Same place, different names

A disjoint set union merges stops that share a normalised name or sit within 2 km of each other, so a round trip shows that the end matches the start.

### Ordering stops while several people edit

Stops are ordered by fractional index keys. Inserting or moving a stop writes one row with a key between its neighbours. If two keys ever get too close to fit another between them, the trip's keys are rebalanced in the same transaction.

### Safe concurrent edits

- **Optimistic locking.** Trips, stops and expenses carry a version number. An edit sends the version it started from, and the update only matches that version. A stale edit gets a 409 with a message such as "Someone else just edited Jaipur. We loaded their changes." The client then refetches the trip.
- **Idempotent creates.** The browser generates the expense ID. A retry after a network failure inserts nothing new and returns the current snapshot, so a flaky connection never charges anyone twice.
- **Claiming a spot.** Claiming a person someone added is a conditional update that only succeeds while the spot is unclaimed, backed by the unique index on trip and user.
- **Transactions.** Every change and its activity entry are written in one transaction.

## Frontend

### Pages

| Path | Page |
| --- | --- |
| `/` | Home: a preview of a trip, my trips, join with a code, the demo button and how it works |
| `/new` | Start a new trip |
| `/j/[code]` | Join a trip from an invite link |
| `/t/[tripId]` | Trip overview |
| `/t/[tripId]/route` | Route planner |
| `/t/[tripId]/expenses` | All expenses with search and filters |
| `/t/[tripId]/balances` | Balances, day replay, settle up and payments |
| `/t/[tripId]/report` | Trip report and closing |
| `/t/[tripId]/people` | People, invite and UPI settings |

### State and data

- **Session.** `lib/session.ts` keeps the token and user in `localStorage`, checks what it reads with type guards, and exposes it through `useSyncExternalStore`. In the demo it also keeps every persona's token, so switching person swaps the token without a new sign in.
- **Server state.** TanStack Query caches one snapshot per trip and user. `useTripMutation` writes the snapshot that a change returns straight into the cache, refreshes the trip list, and shows a toast. On a conflict or a locked trip it refetches and explains what happened.
- **API client.** `lib/api.ts` is a typed class over `fetch`. Errors become an `ApiError` with the status, code and field messages from the server.
- **Trip shell.** `TripShell` loads the snapshot, connects the socket, tracks presence and connection state, and provides a `TripContext` with the snapshot, members by ID, me, admin and closed flags, who is online, and actions to open the expense and invite sheets.
- **The engine in the browser.** The expense sheet runs `resolveExpense` on every keystroke to show each person's share before saving. The balance slider uses `buildTimeline` and `balancesAt`. The route page runs `optimiseOrder`, `itineraryWarnings` and `groupPlaces`. None of these need a request.
- **Places.** Place suggestions come from a built-in list of 75 Indian destinations with coordinates, so no map API key is needed. Stops typed freely still work, just without distances.

### Layout and UI

- Tailwind CSS 4 with design tokens in `globals.css`, the Plus Jakarta Sans font and lucide icons.
- **Phone:** a header and a bottom bar with an orange add button in the middle.
- **Laptop (1024 px and up):** a fixed sidebar with the trip, sections, people and invite.
- **Wide screens (1280 px and up):** pages switch to two columns through a shared `TwoColumn` component.
- Forms and editors open in a `Sheet` dialog: a bottom sheet on phones and a centred panel on larger screens. It closes with Escape.
- Toasts for results, undo and live changes; a custom scrollbar; pointer cursors on everything clickable.

## Security

- **Sessions.** No passwords are stored. A guest session is an HS256 JWT valid for 180 days, and the verifier only accepts HS256. In production the API refuses to start without a `JWT_SECRET` of at least 32 characters.
- **Authorisation.** Every trip request and every socket `trip:watch` checks membership in the database. Admin actions and closed trips are enforced in the services, not only hidden in the UI.
- **Input.** Every body is validated with zod. Route parameters are length checked, and bodies are capped at 200 kB.
- **Transport and headers.** helmet headers, a CORS allowlist from `CORS_ORIGINS`, and the same allowlist for Socket.io.
- **Abuse limits.** Separate rate limits for sign in, demo creation and the rest of the API.
- **Invite codes.** Six characters from a 32-letter alphabet without look-alikes (no I, O, 0 or 1), generated with `crypto.randomBytes`, and unique per trip.
- **Errors.** Unexpected errors are logged on the server and the client only sees a generic message.
- **Secrets.** `.env` files are ignored by git. Only the `.env.example` files are committed.

## Testing

```bash
npm test
```

There are 65 tests, run by Vitest:

| Suite | Tests | Covers |
| --- | --- | --- |
| `shared/test/engine.test.ts` | 16 | A worked sample trip checked against a hand calculation, weighted and exact splits, rejoining, money parsing, trip days across time zones, Held-Karp, place grouping, schemas |
| `shared/test/edge-cases.test.ts` | 16 | Late joiners, early leavers, forced in, partial splits, uneven amounts, debt cycles, concurrent stop inserts, bookings before and after the trip, exact settlement beating greedy, the greedy fallback |
| `shared/test/demo.test.ts` | 4 | The demo trip's dates, charges, a plan of at most three payments, and an itinerary with no warnings |
| `backend/test/api.test.ts` | 27 | The HTTP API end to end with Supertest against in-memory PGlite: auth, trips, joining and claiming, permissions, stale edits, idempotent retries, delete and undo, people leaving and rejoining, the route, closing, the report and demo cleanup |
| `backend/test/realtime.test.ts` | 2 | Sockets without a valid token are refused, and changes and presence reach everyone watching a trip |

The backend tests start a real server with `PGLITE_DIR` unset and an in-memory database, so they need no setup and never touch a real database. `npm run typecheck` checks all three packages.

## Run locally

Requires Node 20.12 or newer.

```bash
npm install
npm run dev
```

The API starts on http://localhost:4000 and the app on http://localhost:3000. With no `DATABASE_URL`, the API uses an embedded PGlite database stored in `backend/.data/pglite`, so no database setup is needed.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API (tsx watch) and the app (Next dev) together |
| `npm test` | Runs the shared engine tests and the API and realtime tests |
| `npm run typecheck` | Type checks all three packages |
| `npm run build` | Bundles the API with esbuild and builds the Next.js app |
| `npm start` | Starts the built API |
| `npm run db:generate -w backend` | Generates a new SQL migration after a schema change |

## Environment variables

Copy `backend/.env.example` to `backend/.env` and `client/.env.example` to `client/.env.local` to override defaults. The API reads `backend/.env` when started from the `backend` folder, and variables already set in the environment win.

| Variable | Where | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend | empty | Postgres connection string. Empty uses PGlite. Use a direct, not pooled, connection |
| `PGLITE_DIR` | backend | `.data/pglite` | Use `memory` for a throwaway database |
| `JWT_SECRET` | backend | dev secret | Required in production, at least 32 characters |
| `CORS_ORIGINS` | backend | any origin | Comma separated list, for example the Vercel URL |
| `PORT` | backend | `4000` | |
| `NODE_ENV` | backend | empty | `production` enforces a real `JWT_SECRET` |
| `DEMO_TTL_HOURS` | backend | `48` | Idle demo trips are deleted after this |
| `RATE_LIMIT` | backend | on | Set to `off` to disable |
| `NEXT_PUBLIC_API_URL` | client | `http://localhost:4000` | Public URL of the API, read at build time |

Migrations run automatically when the API starts.

## Deploy

```mermaid
flowchart LR
  U[Browser] --> V[Vercel: Next.js client]
  U -- API and WebSocket --> R[Render: Express API]
  R --> N[(Neon: Postgres)]
```

**Database.** Create a free Postgres database on Neon and copy its direct connection string.

**API on Render.** Create a Blueprint from this repository. `render.yaml` sets the build command (`npm ci --include=dev && npm run build -w backend`), the start command, the health check at `/api/health`, Node 22 and a generated `JWT_SECRET`. Fill in `DATABASE_URL` with the Neon string and `CORS_ORIGINS` with the app URL once it exists. The build needs `--include=dev` because `NODE_ENV=production` would otherwise skip esbuild.

**App on Vercel.** Import the repository as a single project, set the root directory to `client`, keep the Next.js preset, and set `NEXT_PUBLIC_API_URL` to the Render URL. Vercel installs the npm workspaces from the repository root.

Then add the Vercel URL to `CORS_ORIGINS` on Render and redeploy the API.

## Project structure

```
shared/
  src/            money, split, eligibility, expense, ledger, settle, dsu, route, report, time, schemas, types, realtime, demo
  test/           engine, edge cases and demo tests
backend/
  src/
    index.ts      entry point and graceful shutdown
    server.ts     HTTP and Socket.io server, demo cleanup timer
    app.ts        Express app and middleware
    container.ts  dependency wiring
    config.ts     environment parsing
    routes/       URL to controller mapping
    controllers/  request handling
    services/     business rules
    core/         auth, errors, error handler, validation
    db/           schema, client, migrator
    mappers/      rows to DTOs
    realtime/     Socket.io hub and presence
    utils/        join codes, activity phrases
  drizzle/        SQL migrations
  test/           API and realtime tests
  build.mjs       esbuild bundle
client/
  src/
    app/          pages: home, new trip, join, and the trip screens
    components/   trip screens, sheets, home preview and shared UI
    lib/          API client, session store, queries, realtime client, places, helpers
docs/             user guide in Markdown and PDF, with screenshots
render.yaml       Render Blueprint for the API
```

## Design decisions and limits

- **Guest sessions instead of accounts.** Joining a trip should take seconds, so a name is enough. The trade off is that a session lives in one browser. Someone on a new device can join again and an admin can move their expenses.
- **Whole snapshots instead of patches.** One response shape for every change keeps the client free of merge logic. Trips are small, so the payload stays small.
- **Events as signals, not data.** Socket events only trigger a refetch, so authorisation lives in the HTTP layer and a lost event cannot corrupt state.
- **One engine in two places.** The server is the source of truth. The browser runs the same code only for previews and replay, so the two cannot drift apart.
- **PGlite for development.** No database to install for local work or tests, and the same SQL and migrations as production Postgres.
- **Single API instance.** Presence and socket rooms are kept in memory. Running several API instances would need the Socket.io Redis adapter.
- **Place search is offline.** The built-in list covers popular Indian destinations. Other places can be typed freely but have no coordinates, so their legs show no distance.
