# TripSplit

A collaborative planner for group trips. The group builds a multi-stop route together, logs shared expenses as they happen, sees live balances, and settles up at the end in the fewest possible payments.

People can join late or leave early. An expense is only split between the people who were on the trip when it happened, so the person who arrives on Day 4 never pays for Day 1 dinners.

## Try it

Open the app and press **Try the live demo**. You get a private copy of a finished six-day Rajasthan road trip with four friends: Riya, Karan (who leaves after Day 5), Neha (who joins on Day 4) and Aman. Use the name switcher in the header to view the trip as each person. Open the trip in two browser tabs to watch changes arrive live.

## Features

| Area | What you can do |
| --- | --- |
| Route | Add stops anywhere in the route, reorder them, pick a travel mode for each leg, see distance and travel time per leg, and get a shorter stop order suggested |
| People | Join with a six-letter code from any day, set a leaving day, rejoin later, add friends who are not on the app, and manage admins |
| Expenses | Split equally, by shares or by exact amounts, exclude people, mark fixed bookings that include anyone, tag a stop, and see each person's share live before saving |
| Balances | Live net balance per person, a day slider that replays balances at the end of any day, and payments recorded by UPI or cash |
| Settlement | The minimum number of payments to settle everyone, with a one-tap UPI payment link when the payee has saved a UPI ID |
| Report | Totals, average per day, spend by category, spend per day, who paid what, and a summary to paste in the group chat |
| Live editing | Every change reaches everyone in the trip within a moment, with presence showing who is online |

## How the hard parts work

**Fair splits for late joiners and early leavers.** Each member has one or more active periods. `ActivityIndex` keeps each member's periods sorted, and binary search answers "was this person on the trip at this instant" in O(log p). Expense times are clamped to the trip window, so a hotel booked a week before the trip is split between the people who start the trip.

**Fewest payments to settle.** Finding the true minimum number of payments is NP-hard. TripSplit solves it exactly for real groups and falls back gracefully:

1. A disjoint set union groups people into independent clusters whose balances net to zero, and each cluster is settled separately.
2. Any pair whose balances cancel exactly settles in one payment.
3. For up to 18 remaining people, a bitmask dynamic program finds the largest number of zero-sum subgroups, which gives the proven minimum number of payments.
4. Larger clusters use a greedy largest-debtor to largest-creditor match.

**Shortest stop order.** With the start and end fixed, the middle stops are ordered by Held-Karp dynamic programming for up to 12 stops, and by nearest neighbour plus 2-opt beyond that. Distances use the haversine formula with a road factor.

**Same place, different names.** A disjoint set union merges stops that share a normalised name or sit within 2 km of each other, so a round trip shows that the end matches the start.

**Ordering stops while several people edit.** Stops are ordered by fractional index keys, so inserting or moving a stop writes one row. Keys are rebalanced if two ever collide.

**Safe concurrent edits.** Stops, expenses and trips carry a version number. A stale edit gets a 409 response, and the client reloads the latest state and tells the user. Creating an expense is idempotent through a client-generated id, so a retry on a flaky network never double-charges.

## Architecture

```
client (Next.js)  ──HTTP──▶  backend (Express)  ──▶  Postgres (Neon) or PGlite
       ▲                          │
       └──────── Socket.io ◀──────┘   trip:changed and presence events
shared (TypeScript)  used by both: split engine, settlement, route maths, schemas and types
```

| Package | Stack |
| --- | --- |
| `shared` | TypeScript, zod schemas, the split and settlement engine, route maths, Vitest |
| `backend` | Node 20.12+, Express 5, Drizzle ORM, Postgres through `pg` or embedded PGlite, Socket.io, JWT guest sessions, helmet, rate limiting, Vitest and Supertest |
| `client` | Next.js 16 App Router, React 19, Tailwind CSS 4, TanStack Query, Socket.io client, lucide icons |

The backend is layered as routes, then controller classes, then service classes, built in a single `Container`. The browser runs the same `shared` engine as the server, which is what powers the live split preview and the balance replay.

## Run locally

Requires Node 20.12 or newer.

```bash
npm install
npm run dev
```

The API starts on http://localhost:4000 and the app on http://localhost:3000. With no `DATABASE_URL`, the API uses an embedded PGlite database stored in `backend/.data/pglite`, so no database setup is needed.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the shared engine tests and the API and realtime tests |
| `npm run typecheck` | Type checks all three packages |
| `npm run build` | Bundles the API and builds the Next.js app |

## Environment variables

Copy `backend/.env.example` to `backend/.env` and `client/.env.example` to `client/.env.local` to override defaults.

| Variable | Where | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend | empty | Postgres connection string. Empty uses PGlite |
| `PGLITE_DIR` | backend | `.data/pglite` | Use `memory` for a throwaway database |
| `JWT_SECRET` | backend | dev secret | Required in production, at least 32 characters |
| `CORS_ORIGINS` | backend | any origin | Comma separated list, for example the Vercel URL |
| `PORT` | backend | `4000` | |
| `DEMO_TTL_HOURS` | backend | `48` | Idle demo trips are deleted after this |
| `RATE_LIMIT` | backend | on | Set to `off` to disable |
| `NEXT_PUBLIC_API_URL` | client | `http://localhost:4000` | Public URL of the API, read at build time |

Migrations run automatically when the API starts.

## Deploy

**Database.** Create a free Postgres database on Neon and copy its connection string.

**API on Render.** Create a Blueprint from this repository. `render.yaml` sets the build command (`npm ci --include=dev && npm run build -w backend`), the start command, the health check and a generated `JWT_SECRET`. Fill in `DATABASE_URL` with the Neon string and `CORS_ORIGINS` with the app URL once it exists.

**App on Vercel.** Import the repository, set the root directory to `client`, keep the Next.js preset, and set `NEXT_PUBLIC_API_URL` to the Render URL. Vercel installs the npm workspaces from the repository root.

Then add the Vercel URL to `CORS_ORIGINS` on Render and redeploy the API.

## Project structure

```
shared/src      split engine, settlement, route maths, time zones, schemas, demo data
backend/src     config, db (schema, migrator), core (auth, errors), services, controllers, routes, realtime
backend/drizzle SQL migrations
client/src/app  pages: home, new trip, join, and the trip screens
client/src/components  trip screens, sheets and shared UI
client/src/lib  API client, session store, queries, realtime client, helpers
```
