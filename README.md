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
- [Chosen vertical](#chosen-vertical)
- [Screenshots](#screenshots)
- [Features](#features)
- [Extra features](#extra-features)
- [How it works](#how-it-works)
- [Approach and logic](#approach-and-logic)
- [Context-aware decisions](#context-aware-decisions)
- [Assumptions](#assumptions)
- [Requirements checklist](#requirements-checklist)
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
- [Accessibility](#accessibility)
- [Testing](#testing)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Deploy](#deploy)
- [Project structure](#project-structure)
- [Design decisions and limits](#design-decisions-and-limits)

## Try it

Open the app and press **Try the live demo**. You get a private copy of a finished six-day Rajasthan road trip with four friends: Riya, Karan (who leaves after Day 5), Neha (who joins on Day 4) and Aman. Use the name switcher to view the trip as each person. Open the trip in two browser tabs to watch changes arrive live. Demo trips are deleted automatically after 48 idle hours.

## Chosen vertical

**Travel and group finance:** collaborative trip planning combined with fair cost splitting.

- **Who it is for:** groups of friends on multi-stop trips, where people join late, leave early or skip a stretch, and nobody wants to be the one doing the maths at the end.
- **The promise:** plan the route together, log costs in a few taps, and finish with balances that are exact to the paisa, charge each person only for the days they were there, and settle in the fewest possible payments.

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
| Route | Add stops anywhere in the route, reorder them, give each stop arrival and departure times and notes and see how long you stay there, pick a travel mode for each leg, see distance and travel time per leg, get timing warnings, and get a shorter stop order suggested |
| People | Join with a six-letter code from any day, set a leaving day, rejoin later, add friends who are not on the app, claim a spot someone added for you, and manage admins |
| Expenses | Split equally, by shares or by exact amounts, exclude people, mark fixed bookings that include anyone, tag a stop, and see each person's share live before saving. Admins can include someone in an expense from outside their dates. Deleting can be undone |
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
| Accessibility | A skip link, dialogs that keep keyboard focus inside, radio semantics on single-choice chips, visible focus outlines, labelled charts and reduced motion. See [Accessibility](#accessibility) |
| Hardened web app | Content Security Policy, HSTS and other security headers on every page. See [Security](#security) |
| Compressed API | API responses are gzip compressed, so a full trip snapshot stays small on a phone connection |
| Continuous integration | Every push runs lint, type checks, all tests, the production build and a dependency audit on GitHub Actions |

## How it works

This follows the sample scenario in the brief. The live demo is this same trip, already finished.

1. **Create the trip.** Aman presses **Start a new trip** and enters the name, origin (Delhi), destination (Udaipur), dates (Day 1 to 6), base currency and time zone. The origin and destination become the pinned first and last stops, and Aman becomes the trip admin.
2. **Invite.** **Invite your group** shows a link (`/j/<code>`) and the six-letter invite code. Riya and Karan open the link, type their name and pick the day they join. No password is needed.
3. **Plan the route.** On **Route** they add Jaipur and Pushkar between the ends and pick a mode for each leg: train, car or cab, bus. Each leg shows an estimated distance and travel time, and each stop holds arrival and departure times, the length of the stay and notes. See [Travel modes, times and warnings](#travel-modes-times-and-warnings).
4. **Fixed costs up front.** Aman adds the Jaipur hotel (9,000) with **Choose people**, ticks the three of them and marks it **Booked for exactly these people**.
5. **Expenses as they happen.** Riya adds dinner (2,400) on Day 2 with **Everyone there**. The sheet shows 800 each before it is saved. See [Splitting money fairly to the paisa](#splitting-money-fairly-to-the-paisa).
6. **Change the route mid-trip.** On Day 3 someone inserts Ajmer between Jaipur and Pushkar. It gets an order key between its neighbours, its two legs copy the mode of the leg it split, and every open screen refreshes. See [Ordering stops while several people edit](#ordering-stops-while-several-people-edit).
7. **Late joiner.** On Day 4 Neha opens the same link and joins from Day 4. Karan's scooter rental (1,200) is split four ways, 300 each, while the Day 2 dinner and the hotel stay with the first three. Only an admin can include her in an earlier expense on purpose. See [Late joiners and early leavers](#late-joiners-and-early-leavers).
8. **Live balances.** **Balances** shows everyone's net balance after every change, and a day slider replays the balances at the end of any day. See [Balances and replay](#balances-and-replay).
9. **Close and settle.** On Day 6 the admin closes the trip, which locks it. **Report** shows the total, spend per person, charts by category and by day, what each person paid against their share, and the fewest payments, such as "Karan pays Aman X, Neha pays Riya Y". See [Fewest payments to settle](#fewest-payments-to-settle).
10. **Pay.** Payments by UPI or cash are recorded on **Balances** while the trip is open (an admin can reopen it), and each one shrinks the plan until everyone is settled.

## Approach and logic

The brief has four jobs (plan, collaborate, track, settle), but two problems sit under all of them: the money must be exactly right for every person, and several people must be able to change one trip at the same time. Each design choice serves one of those.

| Decision | Why |
| --- | --- |
| **One deterministic engine, shared by both sides** ([shared/src](shared/src)) | The server uses it to compute balances and the settlement plan. The browser runs the same functions for live split previews, balance replay and route suggestions, so a preview can never disagree with what is saved. No LLM and no randomness touches money |
| **The server is authoritative, with optimistic locking** | Every change runs in one database transaction, and the response is the trip recomputed from stored data. Trips, people, stops and expenses carry a `version`, so a stale edit gets `409 CONFLICT` instead of overwriting. Expense creates are idempotent on an ID the browser generates |
| **Realtime signals, whole snapshots** | After a change the hub sends a small `trip:changed` signal to the trip's room, and every open browser refetches the full `TripSnapshot` over HTTP through the normal membership check. There is no merge logic in the client, and a lost event cannot leave stale data |
| **Date-aware participation** | A person has one or more active periods instead of a plain yes or no membership. The expense's time decides who shares it by default, so late joiners, early leavers and rejoining all follow one rule |
| **Integer money** | Amounts are whole minor units from the form to the database, so there is no floating point drift and every split adds up exactly |

Key algorithms, all in [shared/src](shared/src) unless noted:

| Problem | Approach | Code |
| --- | --- | --- |
| Equal split to the paisa | Everyone gets the floor of the total divided by the number of people, and the leftover units go one each in an order fixed by a 32-bit FNV-1a hash of the expense ID and member ID | `splitEqual`, `hash32` in [split.ts](shared/src/split.ts), [hash.ts](shared/src/hash.ts) |
| Split by shares | Largest remainder method with the same hash as the tie break | `splitByWeights` in [split.ts](shared/src/split.ts) |
| Who was there at a given instant | Each member's periods sorted once, then binary search, O(log p) per check | `ActivityIndex` in [eligibility.ts](shared/src/eligibility.ts) |
| Costs before or after the trip | The expense time is clamped into the trip window | `clampToWindow` in [time.ts](shared/src/time.ts) |
| Fewest payments | A disjoint set union splits people into connected groups, exact opposite pairs settle in one payment, then a bitmask dynamic program over subsets finds the most zero-sum groups for up to 18 people (`EXACT_LIMIT`). Larger groups fall back to greedy largest debtor to largest creditor | `simplifyDebts` in [settle.ts](shared/src/settle.ts), `DisjointSet` in [dsu.ts](shared/src/dsu.ts) |
| Balance replay | Events sorted once into running balances, then binary search per slider move, O(log n) with no request | `buildTimeline`, `balancesAt` in [ledger.ts](shared/src/ledger.ts) |
| Shortest stop order | Held-Karp dynamic programming, O(2^m · m^2), with the start and end fixed, for up to 12 middle stops. Nearest neighbour followed by 2-opt beyond that | `optimiseOrder` in [route.ts](shared/src/route.ts) |
| Distance and travel time | Haversine distance times a road factor of 1.25, rounded to whole km. Time is distance over a typical speed for the mode plus a fixed overhead | `roadKm`, `ROAD_FACTOR`, `estimateMinutes`, `MODE_INFO` in [route.ts](shared/src/route.ts) |
| Inserting stops while others edit | Fractional index order keys, so an insert or move writes one row. If two keys ever collide, the trip's keys are rebalanced in the same transaction | `keyBetween` in [route.ts](shared/src/route.ts), `RouteService` in [route.service.ts](backend/src/services/route.service.ts) |
| Same place under two names | A disjoint set union over stops with the same normalised name or within 2 km of each other | `groupPlaces` in [route.ts](shared/src/route.ts) |

The deeper write-up is in [How the hard parts work](#how-the-hard-parts-work).

## Context-aware decisions

TripSplit makes a number of decisions from the trip's own context: dates, who is there, the route and the balances. All of it is plain deterministic code. No LLM is used anywhere, and none of these decisions moves money on its own.

| Context it reads | Decision it makes | Code |
| --- | --- | --- |
| Each person's active dates and the expense's date and time | **Everyone there** includes exactly the people on the trip at that moment. The live preview says why anyone else is left out, for example "Not on the trip then (From Day 4)" | `resolveExpense` in [expense.ts](shared/src/expense.ts), [expense/participation.ts](client/src/components/trip/expense/participation.ts) |
| A selected person who was away, or exact amounts that do not add up | The expense is flagged as needing a look, with the reason, and the overview lists flagged expenses | [expense.ts](shared/src/expense.ts) |
| Today's date in the trip's time zone | A new expense defaults to now, or to the nearest trip day at noon when today is outside the trip, with you as the payer. The join page defaults to today's trip day, otherwise Day 1 | `initialDraft` in [expense/draft.ts](client/src/components/trip/expense/draft.ts), [join page](client/src/app/j/%5Bcode%5D/page.tsx) |
| Leg distance | A suggested mode until someone picks one: walk under 2 km, car under 40 km, train under 400 km, flight beyond | `suggestMode` in [route.ts](shared/src/route.ts) |
| Leg distance and mode | Estimated travel time per leg for the chosen or suggested mode | `estimateMinutes` in [route.ts](shared/src/route.ts) |
| Planned departure and arrival times | A warning when you would arrive before leaving the previous stop, or when the gap is under 80 percent of the usual travel time | `itineraryWarnings` in [route.ts](shared/src/route.ts) |
| Stop coordinates | A shorter order for the middle stops, shown only when it saves distance, with the km saved and whether every order was checked | `optimiseOrder` in [route.ts](shared/src/route.ts), [route/plan.ts](client/src/components/route/plan.ts), [OptimiseBanner.tsx](client/src/components/route/OptimiseBanner.tsx) |
| A stop inserted into a leg | The two new legs copy the travel mode of the leg that was split | `RouteService` in [route.service.ts](backend/src/services/route.service.ts) |
| A changed trip start date | People who started with the trip move to the new start, while late joiners keep their day | `TripService.update` in [trip.service.ts](backend/src/services/trip.service.ts) |
| Your place in the settlement plan | The overview balance card names your next step, such as "Pay Riya 1,200", "Collect 800 from Neha" or "Settle up in 2 payments" | [overview page](client/src/app/t/%5BtripId%5D/page.tsx) |
| Payee's UPI ID, trip currency and who is paying | **Pay with UPI** appears only on your own payments, in INR trips, to someone who saved a UPI ID, with the amount filled in | [SettlePlan.tsx](client/src/components/trip/SettlePlan.tsx), `upiLink` in [trip.ts](client/src/lib/trip.ts) |
| Today's date when the demo starts | The demo trip is dated so that it ended the day before you opened it, so every screen shows a finished trip | `demoStartDate` in [demo.ts](shared/src/demo.ts) |

## Assumptions

| Assumption | What it means in practice |
| --- | --- |
| One base currency per trip | Chosen from nine currencies when the trip is created. Every amount is stored as whole minor units (paise, cents, yen) in `bigint` columns. There is no conversion between currencies |
| Guest sessions, no passwords | Typing a name creates a guest user. Identity is an HS256 signed token valid for 180 days, kept in that browser's `localStorage`, so identity is per device and browser. On a new device a person joins again |
| The expense's date decides who shares it | By default an expense is split between the people on the trip at that instant. Including someone outside their dates is an explicit admin action |
| Times are local trip times | Each trip has one IANA time zone, the creator's browser zone by default. Days, expense times and stop times are entered and counted in that zone on every device |
| Joining and leaving are by day in the app | Joining from Day 4 means from 00:00 on Day 4 in trip time. Leaving after Day 5 means until 00:00 on Day 6. The API stores exact instants |
| Costs outside the trip dates | A time before Day 1 or after the last day counts as the first or last moment of the trip, so a hotel booked a week early is shared by the people who start the trip |
| Distances are estimates | Straight-line haversine distance times 1.25, rounded to whole km, and travel times from a typical speed per mode. There is no paid maps API. Coordinates come from a built-in list of 73 Indian destinations, and a place typed freely has no distance |
| Settlement exactness has a limit | The plan is the proven minimum while a connected group has at most 18 people with open balances after exact pairs are removed. Bigger groups get a greedy plan, and the report then leaves out the **Proven minimum** label |
| Payments are recorded, not processed | TripSplit records the UPI or cash payments members enter. It never moves money: **Pay with UPI** only opens a `upi://` link in the payer's UPI app |
| Everyone collaborates | Any member can edit the route, expenses and payments, add people who are not on the app, and change their own dates. Trip settings, roles, closing and reopening, other people's dates and including someone outside their dates need an admin |
| Free hosting | The API runs on Render's free plan, so the first request after a quiet spell can take up to a minute. Presence and socket rooms live in memory on a single API instance |

## Requirements checklist

Every item of Sections 4 and 5 of the brief, where it lives, and the test that covers it. Test files: **engine** [shared/test/engine.test.ts](shared/test/engine.test.ts), **edge** [shared/test/edge-cases.test.ts](shared/test/edge-cases.test.ts), **demo** [shared/test/demo.test.ts](shared/test/demo.test.ts), **api** [backend/test/api.test.ts](backend/test/api.test.ts), **realtime** [backend/test/realtime.test.ts](backend/test/realtime.test.ts).

### Section 4: core requirements

| # | Requirement | Implemented in | Tested by |
| --- | --- | --- | --- |
| 4.1.1 | Create a trip with name, origin, destination, dates and base currency | `createTripSchema` in [shared/src/schemas.ts](shared/src/schemas.ts), [backend/src/services/trip.service.ts](backend/src/services/trip.service.ts), [client/src/app/new/page.tsx](client/src/app/new/page.tsx) | api: *creates a trip with pinned start and end*. engine: *validates trips and expenses* |
| 4.1.2 | Invite by shareable link or join code | [backend/src/services/invite.service.ts](backend/src/services/invite.service.ts), [backend/src/utils/join-code.ts](backend/src/utils/join-code.ts), [client/src/components/trip/InviteSheet.tsx](client/src/components/trip/InviteSheet.tsx), [join page](client/src/app/j/%5Bcode%5D/page.tsx) | api: *shows a public preview and is idempotent on rejoin*, *lets someone claim a placeholder added by the group* |
| 4.1.3 | Join an ongoing trip at any time, with the join time recorded | `members.joined_at` and `member_periods.active_from` in [backend/src/db/schema.ts](backend/src/db/schema.ts), [invite.service.ts](backend/src/services/invite.service.ts) | api: *creates a trip with pinned start and end* (Neha active from Day 4), *does not charge a late joiner for earlier expenses* |
| 4.1.4 | Mark someone as left from a point, so later expenses skip them | [backend/src/services/member.service.ts](backend/src/services/member.service.ts), [client/src/components/trip/MemberSheet.tsx](client/src/components/trip/MemberSheet.tsx), [shared/src/eligibility.ts](shared/src/eligibility.ts) | api: *stops charging someone after they leave and again after they rejoin*. edge: *leaver is not charged after exit* |
| 4.1.5 | Trip Admin and Member roles | [backend/src/services/access.service.ts](backend/src/services/access.service.ts) | api: *keeps at least one admin and limits who can edit whom*, *locks changes until reopened and only admins can close*, *only lets an admin include someone anyway* |
| 4.1.6 | Everyone sees the same data, changes visible to others (realtime) | [backend/src/realtime/hub.ts](backend/src/realtime/hub.ts), [TripShell.tsx](client/src/components/trip/TripShell.tsx), [useRealtime.ts](client/src/components/trip/useRealtime.ts) | realtime: *pushes changes and presence to everyone watching the trip*, *rejects sockets without a valid token*. api: *blocks outsiders and unknown trips* |
| 4.2.1 | Origin, destination and any number of stops between | [backend/src/services/route.service.ts](backend/src/services/route.service.ts) | api: *creates a trip with pinned start and end*, *moves, reorders and removes stops* |
| 4.2.2 | Add, remove, edit and reorder stops, including in the middle | [route.service.ts](backend/src/services/route.service.ts), [route page](client/src/app/t/%5BtripId%5D/route/page.tsx) | api: *inserts between stops and copies the travel mode*, *moves, reorders and removes stops*, *detects stale stop edits* |
| 4.2.3 | A travel mode per leg: car or cab, bus, train, flight, bike, walking | `TRAVEL_MODES` in [shared/src/types.ts](shared/src/types.ts), `RouteService.setLeg` | edge: *mode change persists per leg*. api: *inserts between stops and copies the travel mode* |
| 4.2.4 | Arrival and departure, duration of stay and notes per stop | `stops` table in [schema.ts](backend/src/db/schema.ts), stop schemas in [schemas.ts](shared/src/schemas.ts), [client/src/components/trip/StopSheet.tsx](client/src/components/trip/StopSheet.tsx) | api: *detects stale stop edits* (edits notes). demo: *has a believable itinerary with no warnings* |
| 4.2.5 | The route is shared and changes reach everyone | [hub.ts](backend/src/realtime/hub.ts) | realtime: *pushes changes and presence to everyone watching the trip* |
| 4.3.1 | Expense with title, amount, six categories, date, one payer and who shares it | `CATEGORIES` in [types.ts](shared/src/types.ts), `createExpenseSchema` in [schemas.ts](shared/src/schemas.ts), [backend/src/services/expense.service.ts](backend/src/services/expense.service.ts), [client/src/components/trip/ExpenseSheet.tsx](client/src/components/trip/ExpenseSheet.tsx) | engine: *validates trips and expenses*. api: *validates exact splits and unknown people* |
| 4.3.2 | Equal split among selected people, and exact amounts | [shared/src/split.ts](shared/src/split.ts), [shared/src/expense.ts](shared/src/expense.ts) | engine: *exact split must add up*. edge: *partial split only affects selected people*. api: *validates exact splits and unknown people* |
| 4.3.3 | Late joiners only charged from their join time, admin may include them earlier, same for leavers | [eligibility.ts](shared/src/eligibility.ts), `FORCED_IN` in [expense.ts](shared/src/expense.ts), admin check in [expense.service.ts](backend/src/services/expense.service.ts) | edge: *late joiner is not charged for earlier expenses*, *admin can explicitly include a late joiner in an earlier expense*. engine: *charges Neha only from Day 4*. api: *does not charge a late joiner for earlier expenses*, *only lets an admin include someone anyway*, *stops a member from adding someone anyway on edit* |
| 4.3.4 | Fixed costs entered up front with the people who pay | `isFixed` in [expense.ts](shared/src/expense.ts), `clampToWindow` in [time.ts](shared/src/time.ts) | engine: *charges Neha only from Day 4* (hotel booked for three). edge: *pre-trip bookings are shared by the people who start the trip* |
| 4.3.5 | Rounding always adds up to the total | [split.ts](shared/src/split.ts) | edge: *shares always sum to total for amounts that do not divide evenly* (1,000 random cases). engine: *splits by weights with largest remainder* |
| 4.4 | Running net balance per person at any point | `computeLedger`, `buildTimeline`, `balancesAt` in [shared/src/ledger.ts](shared/src/ledger.ts), [balances page](client/src/app/t/%5BtripId%5D/balances/page.tsx) | engine: *balances add to zero and match the hand calculation*, *timeline gives balances at any point*. api: *lists my trips with my balance* |
| 4.5 | Closing the trip | `TripService.close` in [trip.service.ts](backend/src/services/trip.service.ts), [report page](client/src/app/t/%5BtripId%5D/report/page.tsx) | api: *locks changes until reopened and only admins can close* |
| 4.5.1 | Total trip cost and spend per person | `buildReport` in [shared/src/report.ts](shared/src/report.ts) | engine: *builds the report*. api: *builds the report* |
| 4.5.2 | Spend by category, with charts | `byCategory` in [report.ts](shared/src/report.ts), [client/src/components/trip/charts.tsx](client/src/components/trip/charts.tsx) | engine: *builds the report* |
| 4.5.3 | Spend per day | `byDay` in [report.ts](shared/src/report.ts), [charts.tsx](client/src/components/trip/charts.tsx) | engine: *builds the report*. api: *builds the report* (pre-trip spend in its own bucket) |
| 4.5.4 | Paid against consumed per person | `paid` and `consumed` per member in [ledger.ts](shared/src/ledger.ts) | engine: *balances add to zero and match the hand calculation*, *charges Neha only from Day 4* |
| 4.5.5 | Who pays whom, in the fewest payments | [shared/src/settle.ts](shared/src/settle.ts), [shared/src/dsu.ts](shared/src/dsu.ts) | engine: *settles with 3 transfers instead of 6 pairwise debts*. edge: *exact DP beats greedy on grouped balances*, *every plan clears all balances*. demo: *balances clear with at most three payments* |
| 4.6 | Design system, responsive, loading, empty and error states, quick entry | Tokens in [client/src/app/globals.css](client/src/app/globals.css), `Skeleton` and `EmptyState` in [ui/feedback.tsx](client/src/components/ui/feedback.tsx), `TwoColumn` in [ui/layout.tsx](client/src/components/ui/layout.tsx), [TripShell.tsx](client/src/components/trip/TripShell.tsx), [ExpenseSheet.tsx](client/src/components/trip/ExpenseSheet.tsx) | axe-core: 0 violations on every screen at desktop and phone sizes. jsx-a11y lint rules in CI. Phone and laptop screenshots above |
| 4.7 | Live on a public URL with the code on GitHub | [render.yaml](render.yaml), Vercel, links at the top | CI runs the production build on every push. Health check at `/api/health` |

### Section 5: edge cases

| Scenario | Implemented in | Tested by |
| --- | --- | --- |
| Person joins mid-trip | `ActivityIndex` in [eligibility.ts](shared/src/eligibility.ts), `resolveExpense` in [expense.ts](shared/src/expense.ts) | edge: *late joiner is not charged for earlier expenses*, *admin can explicitly include a late joiner in an earlier expense*. api: *does not charge a late joiner for earlier expenses* |
| Person leaves early | Same, with `active_until` on the member's period | edge: *leaver is not charged after exit*, *post-trip costs skip people who already left*. api: *stops charging someone after they leave and again after they rejoin*. demo: *charges the late joiner and the early leaver correctly* |
| Expense split among only some people | `CUSTOM` scope in [expense.ts](shared/src/expense.ts) | edge: *partial split only affects selected people* |
| Same person pays and is in the split | `net = paid - consumed + sent - received` in [ledger.ts](shared/src/ledger.ts) | edge: *payer share is not owed to self* |
| Amounts that do not divide evenly | `splitEqual`, `splitByWeights` in [split.ts](shared/src/split.ts) | edge: *shares always sum to total for amounts that do not divide evenly*. api: *does not charge a late joiner for earlier expenses* (1,000.01 becomes 500.00 and 500.01) |
| Circular debts (A to B to C to A) | `simplifyDebts` in [settle.ts](shared/src/settle.ts) | edge: *cycle collapses to zero transfers* |
| Two people editing at the same time | Version checks in [trip.service.ts](backend/src/services/trip.service.ts), [member.service.ts](backend/src/services/member.service.ts), [route.service.ts](backend/src/services/route.service.ts) and [expense.service.ts](backend/src/services/expense.service.ts), idempotent expense creates, one transaction per change | api: *detects stale trip edits*, *rejects stale edits and supports delete with undo*, *detects stale stop edits*, *rejects a stale member edit and keeps the first change*, *is idempotent when the client retries with the same id*, *keeps both stops when two people insert into the same gap* |
| New stop added between two stops | `keyBetween` in [route.ts](shared/src/route.ts), [route.service.ts](backend/src/services/route.service.ts) | edge: *insert between keeps order and copies mode*, *concurrent inserts into the same gap both survive in a stable order*. api: *inserts between stops and copies the travel mode*, *keeps both stops when two people insert into the same gap* |
| Travel mode changed between two stops | `RouteService.setLeg` (`PUT /legs`), one row per stop pair in `legs` | edge: *mode change persists per leg*. api: *inserts between stops and copies the travel mode* |

## Tech stack

| Package | Stack |
| --- | --- |
| `shared` | TypeScript, zod schemas, the split and settlement engine, route maths, `fractional-indexing`, Vitest |
| `backend` | Node 20.12+, Express 5, Drizzle ORM, Postgres through `pg` or embedded PGlite, Socket.io 4, JWT guest sessions, helmet, compression, express-rate-limit, esbuild, Vitest and Supertest |
| `client` | Next.js 16 App Router, React 19, Tailwind CSS 4, TanStack Query 5, Socket.io client, lucide icons, Vitest |
| Tooling | ESLint 9 with typescript-eslint, react-hooks and jsx-a11y, Prettier, GitHub Actions |

The repository is an npm workspaces monorepo. TypeScript runs in strict mode in all three packages, and ESLint treats `no-explicit-any` as an error, so the code base has no `any` types.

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
    MW[Middleware: helmet, CORS, gzip, JSON, auth, rate limits]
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
| `MemberService` | Adds people who are not on the app, edits names, join and leave days and roles with a version check, and rejoin |
| `RouteService` | Stops, moves, reordering, legs and order key rebalancing |
| `ExpenseService` | Create (idempotent), update with version check, soft delete and restore, and the admin-only rule for including someone outside their dates |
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
4. `compression`, which gzips responses for clients that accept it.
5. JSON bodies up to 200 kB.
6. `authenticate`, which reads a Bearer token if present and sets `req.userId`.
7. Rate limits: 40 requests per 10 minutes on `/api/auth`, 20 per 10 minutes on `/api/demo`, and 600 per minute on the rest of `/api`.
8. The routes, then a JSON 404 handler and the error handler.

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

Returning the whole trip keeps the client simple: it never merges partial updates, and balances are always computed by the server from the stored data. The server loads a trip's tables in parallel queries, and responses are gzip compressed. The demo trip's snapshot: 16,387 bytes as JSON, 3,609 bytes gzipped (78% smaller).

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
    int stay_minutes
    text notes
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
- **Participants** have a `kind`: `SELECTED` for a custom split, `EXCLUDED` to leave someone out of an everyone split, and `FORCED_IN` to charge someone who was not on the trip at the time. Only an admin can add a `FORCED_IN` row. `weight` holds shares, and `exact_minor` holds exact amounts.
- **Soft deletes** on stops, expenses and transfers (`deleted_at`) make Undo possible and keep history intact.
- **Version columns** count edits. Edits to trips, people, stops and expenses must send the version they started from.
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
| PATCH | `/trips/:tripId/members/:memberId` | Self or admin | Name, join and leave days, role (versioned) |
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

Every route that changes a trip returns the new `TripSnapshot`. While a trip is closed, joining and every change to people, stops, expenses and payments is refused with `423 LOCKED`. Adding an expense participant with kind `FORCED_IN` (Include anyway) needs an admin, and a member gets `403 FORBIDDEN`.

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
| Everyone there | Everyone active at that instant, minus anyone excluded, plus anyone an admin included anyway |
| Choose people | The selected people who were active, plus anyone an admin included anyway. Selected people who were away are dropped, and the expense is flagged so someone checks it |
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

- **Optimistic locking.** Trips, people, stops and expenses carry a version number. An edit sends the version it started from, and the update only matches that version. A stale edit gets a 409 with a message such as "Someone else just edited Jaipur. We loaded their changes." The client then refetches the trip.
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
- **Trip shell.** `TripShell` loads the snapshot, connects the socket through the `useRealtime` hook, tracks presence and connection state, and provides a `TripContext` with the snapshot, members by ID, me, admin and closed flags, who is online, and actions to open the expense and invite sheets.
- **Small, single-purpose modules.** Big screens are split into a hook for state (`useExpenseDraft`, `useRoutePlan`, `useInviteSheet`), pure functions for rules and payloads (`expense/validation.ts`, `expense/payload.ts`, `route/plan.ts`) and small presentational components, so the rules are testable without React.
- **The engine in the browser.** The expense sheet runs `resolveExpense` on every keystroke to show each person's share before saving. The balance slider uses `buildTimeline` and `balancesAt`. The route page runs `optimiseOrder`, `itineraryWarnings` and `groupPlaces`. None of these need a request.
- **Places.** Place suggestions come from a built-in list of 73 Indian destinations with coordinates, so no map API key is needed. Stops typed freely still work, just without distances.

### Layout and UI

- Tailwind CSS 4 with design tokens in `globals.css`, the Plus Jakarta Sans font and lucide icons.
- **Phone:** a header and a bottom bar with an orange add button in the middle.
- **Laptop (1024 px and up):** a fixed sidebar with the trip, sections, people and invite.
- **Wide screens (1280 px and up):** pages switch to two columns through a shared `TwoColumn` component.
- Forms and editors open in a `Sheet` dialog: a bottom sheet on phones and a centred panel on larger screens. It keeps keyboard focus inside while open, closes with Escape, and returns focus to where it was.
- Toasts for results, undo and live changes; a custom scrollbar; pointer cursors on everything clickable.

## Security

- **Sessions.** No passwords are stored. A guest session is an HS256 JWT valid for 180 days, and the verifier only accepts HS256. In production the API refuses to start without a `JWT_SECRET` of at least 32 characters.
- **Authorisation.** Every trip request and every socket `trip:watch` checks membership in the database. Admin actions and closed trips are enforced in the services, not only hidden in the UI. For example, including someone in an expense outside their dates returns `403` for a member, and the UI offers it only to admins.
- **Input.** Every body is validated with zod. Route parameters are length checked, and bodies are capped at 200 kB.
- **API transport and headers.** helmet headers, a CORS allowlist from `CORS_ORIGINS`, and the same allowlist for Socket.io.
- **Web app headers.** Every page of the Next.js app is served with:

  | Header | Setting |
  | --- | --- |
  | `Content-Security-Policy` | `frame-ancestors 'none'`, and `connect-src` limited to the app itself and the API, including its `wss:` socket |
  | `Strict-Transport-Security` | HTTPS only (HSTS) |
  | `X-Content-Type-Options` | `nosniff` |
  | `Referrer-Policy` | Limits what the browser sends to other sites |
  | `Permissions-Policy` | Turns off browser features the app does not use |
  | `X-Frame-Options` | Stops other sites framing the app, for older browsers |

- **Abuse limits.** Separate rate limits for sign in, demo creation and the rest of the API.
- **Invite codes.** Six characters from a 32-letter alphabet without look-alikes (no I, O, 0 or 1), generated with `crypto.randomBytes`, and unique per trip.
- **Errors.** Unexpected errors are logged on the server and the client only sees a generic message.
- **Secrets.** `.env` files are ignored by git. Only the `.env.example` files are committed.
- **Dependencies.** `npm audit` runs in CI on every push, and the production dependencies have 0 known vulnerabilities.
- **Code checks.** ESLint with typescript-eslint (`no-explicit-any` as an error), react-hooks and jsx-a11y runs in CI with zero warnings allowed.

## Accessibility

| What | How |
| --- | --- |
| Skip link | A skip link at the top of the page takes keyboard users past the navigation to the main content |
| Dialogs | Sheets are `role="dialog"` with `aria-modal` and a labelled title. Focus moves in when one opens, stays trapped inside, Escape closes it, and focus returns to the control that opened it |
| Single-choice chips | Choices such as the split type and the travel mode use `radiogroup` and `radio` roles with `aria-checked` |
| Focus | A visible 2 px brand-coloured outline on `:focus-visible` for every focusable element, set in [globals.css](client/src/app/globals.css) |
| Charts | The category chart is an image labelled with every category and its percentage, and the day chart is a list whose bars are labelled with the day and amount |
| Motion | `prefers-reduced-motion: reduce` turns off the sheet, fade, toast and loading skeleton animations ([globals.css](client/src/app/globals.css)) |
| Icons and buttons | Decorative icons are `aria-hidden`, and icon-only controls such as Close and the share steppers carry an `aria-label` |
| Lint | `eslint-plugin-jsx-a11y` recommended rules run on the whole client in CI |

**axe-core result:** 0 violations in 20 audits with axe-core 4.14.1 (WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices): home, new trip, join, the six trip screens and the open expense sheet, each at desktop (1440 x 900) and phone (390 x 844) sizes, on a production build.

## Testing

```bash
npm test
```

There are 182 tests (shared 39, backend 36, client 107), run by Vitest across the three packages:

| Suite | Covers |
| --- | --- |
| `shared/test/engine.test.ts` | A worked sample trip checked against a hand calculation, weighted and exact splits, rejoining, money parsing, trip days across time zones, Held-Karp, place grouping, schemas, including friendly messages for missing fields and the version required on member edits |
| `shared/test/edge-cases.test.ts` | Late joiners, early leavers, forced in, partial splits, uneven amounts, debt cycles, concurrent stop inserts, bookings before and after the trip, exact settlement beating greedy, the greedy fallback |
| `shared/test/demo.test.ts` | The demo trip's dates, charges, a plan of at most three payments, and an itinerary with no warnings |
| `backend/test/api.test.ts` | The HTTP API end to end with Supertest against in-memory PGlite: auth, trips, joining and claiming, permissions, stale edits, idempotent retries, delete and undo, people leaving and rejoining, the route, closing, the report and demo cleanup |
| `backend/test/api.test.ts`: *including someone outside their dates* | Only an admin can include someone anyway (`403` for a member), a member can still edit an expense that keeps an admin's choice, and a member cannot add someone anyway on edit |
| `backend/test/api.test.ts`: member versions | Member edits require a version, a stale member edit gets `409 CONFLICT` and the first change is kept, and every write to a person bumps the version |
| `backend/test/api.test.ts`: compression | A large snapshot is gzip compressed when the client accepts it |
| `backend/test/realtime.test.ts` | Sockets without a valid token are refused, and changes and presence reach everyone watching a trip |
| `client/test/*.test.ts` | Unit tests for the browser library in `client/src/lib`: the typed API client and its error handling, mapping zod issues to form fields and time zone defaults, the session store and demo persona switching, the place catalogue and search, trip day labels, active periods and UPI links, and small helpers |

The backend tests start a real server with `PGLITE_DIR` unset and an in-memory database, so they need no setup and never touch a real database. The client tests run in Node with no browser. `npm run typecheck` checks all three packages.

### Coverage

```bash
npm run coverage
```

Coverage is measured by Vitest with the V8 provider in each package. For the client it covers the library code in `client/src/lib`.

| Package | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `shared` (the money and route engine) | 90.4% | 84.0% | 85.7% | 90.4% |
| `backend` | 93.2% | 81.8% | 86.2% | 93.2% |
| `client/src/lib` | 86.9% | 100% | 98.8% | 86.9% |

### Continuous integration

A GitHub Actions workflow runs on every push, and each step must pass:

| Step | Command |
| --- | --- |
| Lint | `npm run lint`: ESLint with typescript-eslint (`no-explicit-any` as an error), react-hooks and jsx-a11y, with zero warnings allowed |
| Format | `npm run format:check`: Prettier on every source, style and workflow file |
| Type check | `npm run typecheck`: `strict` plus `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noImplicitOverride` and `noFallthroughCasesInSwitch` in all three packages |
| Tests | `npm run coverage`: every test with coverage |
| Build | `npm run build`: the esbuild API bundle and the Next.js production build |
| Audit | `npm audit`. The production dependencies currently have 0 known vulnerabilities |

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
| `npm test` | Runs the shared engine tests, the API and realtime tests, and the client unit tests |
| `npm run coverage` | Runs the same tests with V8 coverage for each package |
| `npm run lint` | Runs ESLint over the whole repository with zero warnings allowed |
| `npm run format` | Formats every source, style and workflow file with Prettier (`format:check` only checks) |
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
    components/
      ui/         design system: Button, Sheet, Field, Avatar, Chip, Pill, layout, feedback, toasts
      home/       home page sections and the demo starter
      route/      route planner: timeline, stop cards, travel mode picker, optimise banner, pure route maths
      trip/       trip shell (sidebar, phone header, tab bar, realtime hook), sheets and charts
        expense/  expense sheet parts: draft, validation, payload, participation, pickers, split editor
        stop/     stop sheet parts: draft, stay duration, day and time fields, place suggestions
    lib/          API client, session store, queries, realtime client, places, helpers
  test/           unit tests for the lib folder
docs/             user guide in Markdown and PDF, with screenshots
.github/workflows/  CI: lint, format, type check, tests with coverage, build and audit
eslint.config.mjs ESLint rules for all three packages
render.yaml       Render Blueprint for the API
```

## Design decisions and limits

- **Guest sessions instead of accounts.** Joining a trip should take seconds, so a name is enough. The trade off is that a session lives in one browser. Someone on a new device can join again and an admin can move their expenses.
- **Whole snapshots instead of patches.** One response shape for every change keeps the client free of merge logic. Trips are small and responses are gzip compressed, so the payload stays small (the demo trip: 16,387 bytes as JSON, 3,609 bytes gzipped (78% smaller)).
- **Events as signals, not data.** Socket events only trigger a refetch, so authorisation lives in the HTTP layer and a lost event cannot corrupt state.
- **One engine in two places.** The server is the source of truth. The browser runs the same code only for previews and replay, so the two cannot drift apart.
- **PGlite for development.** No database to install for local work or tests, and the same SQL and migrations as production Postgres.
- **Single API instance.** Presence and socket rooms are kept in memory. Running several API instances would need the Socket.io Redis adapter.
- **Place search is offline.** The built-in list covers popular Indian destinations. Other places can be typed freely but have no coordinates, so their legs show no distance.
