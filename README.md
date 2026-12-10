# TripSplit

A collaborative planner for group trips. The group builds a multi-stop route together, logs shared expenses as they happen, sees live balances, and settles up at the end in the fewest possible payments. Everyone has an account with a username, so friends can be added to a trip by name and every trip stays in one place on any device.

People can join late or leave early. An expense is only split between the people who were on the trip when it happened, so the person who arrives on Day 4 never pays for Day 1 dinners.

| | |
| --- | --- |
| **Live app** | https://tripsplit.ms-sat.live (press **Try the live demo**) |
| **API health check** | https://www.tripsplit-api.ms-sat.live/api/health |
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
- [Accounts and sessions](#accounts-and-sessions)
- [Inviting people and trip history](#inviting-people-and-trip-history)
- [Invitations, notifications and exiting](#invitations-notifications-and-exiting)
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

Open the app and press **Try the live demo**. No account is needed. You get a private copy of a finished six-day Rajasthan road trip with four friends: Riya, Karan (who leaves after Day 5), Neha (who joins on Day 4) and Aman. Use the name switcher to view the trip as each person. Open the trip in two browser tabs to watch changes arrive live. Demo trips are deleted automatically after 48 idle hours.

To plan a real trip, press **Create an account**. Sign up with a username, your email and a password (a 6 digit code confirms the email), or with Google.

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
| Accounts | Sign up with a username (checked live as you type), email and password, or with Google. Sign in with a password or a code sent by email, reset a forgotten password by email, and stay signed in on one device at a time |
| People | Add friends straight away by searching their username or email, invite an email that has no account yet, join with a six-letter code from any day, set a leaving day, rejoin later, add friends who are not on the app, claim a spot someone added for you, and manage admins |
| Profile | Edit your name, username and UPI ID, see the history of every trip you are part of with your balance in each, and delete or remove a trip once it is settled |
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
| Accounts with usernames | Sign up with a unique username, an email confirmed by a 6 digit code, and a password. Trips joined as a guest in the same browser before accounts existed move into the new account |
| Live username check | Availability is checked while you type, with a short debounce, against an in-memory prefix tree (trie) of every username, and taken names come with free suggestions |
| Google sign in | One tap with Google. Signing in with a Google account that has no TripSplit account opens sign up with the name and email filled in |
| Email codes | Sign in with a code sent by email instead of a password, and reset a forgotten password the same way. Emails use a branded HTML template |
| One device at a time | Signing in on a new device signs the old one out at once, over the socket, with no refresh |
| Find people by username or email | One search box finds people by username or email as you type, sends them an invite in one tap, says when a username is not found, and offers to email an invite to an address with no account |
| Invites you accept | Nobody is put on a trip without saying yes. An invite waits in the person's notifications until they accept or decline it, and the sender or an admin can cancel it |
| Notifications | A bell with an unread count and a notifications page tell you about invites, people joining or exiting, expenses split with you, payments, and trips being closed, reopened or deleted. New ones arrive live with a toast |
| Exit a trip | A member can exit a trip once their own balance is zero. They lose access, their name stays on past expenses, and they can come back if someone invites them again |
| Trip history | A profile page lists every trip you are part of, upcoming first, with your balance and the date it will be cleaned up |
| Automatic cleanup | Trips are deleted automatically 90 days after they end |
| Delete only when settled | An admin can delete a trip for everyone once everyone is settled, and a member can exit it once their own balance is zero |
| Analytics | Google Tag Manager and Google Analytics on the production site |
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

1. **Create the trip.** Aman signs in, presses **Start a new trip** and enters the name, origin (Delhi), destination (Udaipur), dates (Day 1 to 6), base currency and time zone. The origin and destination become the pinned first and last stops, and Aman becomes the trip admin.
2. **Invite.** In **Invite your group** Aman types `@riya` and adds Riya in one tap, and she sees the trip at once. Karan has no account yet, so Aman types his email and sends him an invite. The sheet also shows a link (`/j/<code>`) and the six-letter invite code. Karan opens the link, creates an account and picks the day he joins.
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
| A username being typed | Says whether it is free, too short, reserved or taken, and offers free variants of a taken name | `usernameProblem` in [account.ts](shared/src/account.ts), `UsernameIndexService` in [username-index.service.ts](backend/src/services/username-index.service.ts) |
| What was typed in the invite search | A `@name` or plain word searches usernames by prefix, an address with `@` and a dot searches emails, and a half-typed email gets a hint to finish it | `classifySearch` in [search.ts](client/src/lib/search.ts), `PeopleService` in [people.service.ts](backend/src/services/people.service.ts) |
| Balances and your role when you remove a trip | An admin deletes the trip for everyone once all balances are zero. A member removes it from their own history once their own balance is zero. Otherwise the reason is shown, such as "You still owe 1,200" | `TripService.remove` and `history` in [trip.service.ts](backend/src/services/trip.service.ts) |
| A sign in with an account that does not exist | Opens sign up with the email, password or Google details already filled in | [authFlow.ts](client/src/lib/authFlow.ts), [authDraft.ts](client/src/lib/authDraft.ts) |

## Assumptions

| Assumption | What it means in practice |
| --- | --- |
| One base currency per trip | Chosen from nine currencies when the trip is created. Every amount is stored as whole minor units (paise, cents, yen) in `bigint` columns. There is no conversion between currencies |
| Accounts, one device at a time | Everyone except demo visitors has an account with a unique username and a verified email, and signs in with a password, an email code or Google. A session is a 15 minute access token kept in memory plus a 30 day refresh token in an httpOnly cookie. Signing in on another device ends the older session |
| Trips are kept for 90 days | A trip is deleted automatically 90 days after its end date. The profile shows the date for each trip |
| Removing a trip needs settled balances | Nobody can lose track of money they owe or are owed: deleting needs everyone settled, and hiding a trip from your own history needs your own balance at zero |
| The expense's date decides who shares it | By default an expense is split between the people on the trip at that instant. Including someone outside their dates is an explicit admin action |
| Times are local trip times | Each trip has one IANA time zone, the creator's browser zone by default. Days, expense times and stop times are entered and counted in that zone on every device |
| Joining and leaving are by day in the app | Joining from Day 4 means from 00:00 on Day 4 in trip time. Leaving after Day 5 means until 00:00 on Day 6. The API stores exact instants |
| Costs outside the trip dates | A time before Day 1 or after the last day counts as the first or last moment of the trip, so a hotel booked a week early is shared by the people who start the trip |
| Distances are estimates | Straight-line haversine distance times 1.25, rounded to whole km, and travel times from a typical speed per mode. There is no paid maps API. Coordinates come from a built-in list of 73 Indian destinations, and a place typed freely has no distance |
| Settlement exactness has a limit | The plan is the proven minimum while a connected group has at most 18 people with open balances after exact pairs are removed. Bigger groups get a greedy plan, and the report then leaves out the **Proven minimum** label |
| Payments are recorded, not processed | TripSplit records the UPI or cash payments members enter. It never moves money: **Pay with UPI** only opens a `upi://` link in the payer's UPI app |
| Everyone collaborates | Any member can edit the route, expenses and payments, add people who are not on the app, and change their own dates. Trip settings, roles, closing and reopening, other people's dates and including someone outside their dates need an admin |
| Free hosting | The API runs on Render's free plan, so the first request after a quiet spell can take up to a minute. Presence and socket rooms live in memory on a single API instance, while session versions, email codes and the username index are shared through Redis |

## Requirements checklist

Every item of Sections 4 and 5 of the brief, where it lives, and the test that covers it. Test files: **engine** [shared/test/engine.test.ts](shared/test/engine.test.ts), **edge** [shared/test/edge-cases.test.ts](shared/test/edge-cases.test.ts), **demo** [shared/test/demo.test.ts](shared/test/demo.test.ts), **api** [backend/test/api.test.ts](backend/test/api.test.ts), **realtime** [backend/test/realtime.test.ts](backend/test/realtime.test.ts), **social** [backend/test/social.test.ts](backend/test/social.test.ts).

### Section 4: core requirements

| # | Requirement | Implemented in | Tested by |
| --- | --- | --- | --- |
| 4.1.1 | Create a trip with name, origin, destination, dates and base currency | `createTripSchema` in [shared/src/schemas.ts](shared/src/schemas.ts), [backend/src/services/trip.service.ts](backend/src/services/trip.service.ts), [client/src/app/new/page.tsx](client/src/app/new/page.tsx) | api: *creates a trip with pinned start and end*. engine: *validates trips and expenses* |
| 4.1.2 | Invite by shareable link or join code | [backend/src/services/invite.service.ts](backend/src/services/invite.service.ts), [backend/src/utils/join-code.ts](backend/src/utils/join-code.ts), [client/src/components/trip/InviteSheet.tsx](client/src/components/trip/InviteSheet.tsx), [join page](client/src/app/j/%5Bcode%5D/page.tsx). Also by username or email: [people.service.ts](backend/src/services/people.service.ts), [trip/invite](client/src/components/trip/invite) | api: *shows a public preview and is idempotent on rejoin*, *lets someone claim a placeholder added by the group*. social: user search, adding an account to a trip and email invites |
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
| `shared` | TypeScript, zod schemas, the split and settlement engine, route maths, the username prefix tree, `fractional-indexing`, Vitest |
| `backend` | Node 20.12+, Express 5, Drizzle ORM, Postgres through `pg` or embedded PGlite, Socket.io 4, JWT access tokens with rotating refresh tokens, scrypt password hashing, Redis through ioredis, Nodemailer, Google ID token checks, helmet, compression, express-rate-limit, esbuild, Vitest and Supertest |
| `client` | Next.js 16 App Router, React 19, Tailwind CSS 4, TanStack Query 5, Socket.io client, Google Identity Services, Google Tag Manager, lucide icons, Vitest |
| Services | Neon Postgres, Redis Cloud, Brevo SMTP, Google OAuth, Render and Vercel |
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
  KV[(Redis or in-memory store)]
  MAIL[SMTP mail]
  GOOGLE[Google sign in keys]

  RQ -- HTTPS JSON and refresh cookie --> MW
  SC <-- WebSocket --> HUB
  S --> DB
  S --> KV
  S --> MAIL
  S --> GOOGLE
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
| Entry | `index.ts`, `server.ts` | Loads `.env` when present, reads config, opens the database, runs migrations, loads the username index, starts HTTP and Socket.io, schedules demo cleanup and the 90 day retention sweep every hour, shuts down cleanly on SIGINT and SIGTERM |
| App | `app.ts` | Builds the Express app and its middleware |
| Container | `container.ts` | Creates every service and controller once and wires their dependencies by constructor injection |
| Routes | `routes/` | Map URLs to controller methods. No logic |
| Controllers | `controllers/` | Read the user and route params, validate the body with the shared zod schema, call one service method, and send the result |
| Services | `services/` | Business rules, permission checks, transactions, optimistic locking and activity logging |
| Core | `core/` | Token service, password hashing, the refresh cookie, auth middleware, error classes, the error handler and the validation helper |
| Infrastructure | `infra/` | The key value store (Redis, or memory for development and tests), the mailer (SMTP, the console in development, or off), the Google ID token verifier and the clock |
| Database | `db/` | Drizzle schema, the database client for Postgres or PGlite, the migrator and database error helpers |
| Mappers | `mappers/dto.ts` | Turn database rows into the DTOs defined in `shared` |
| Realtime | `realtime/hub.ts` | Socket.io server, trip rooms and presence |

Controllers extend `Controller`, which provides `userId(req)`, `param(req, name)` with a length check, and `send`. Trip controllers extend `TripScopedController`, whose `sendChange` publishes the change and responds with the new snapshot in one step.

### Services

| Service | Responsibility |
| --- | --- |
| `AccessService` | Finds the caller's membership in a trip and enforces three levels: member, editable (trip is open) and admin |
| `AuthService` | Username checks, sign up with an email code, sign in with a password or an email code, and password reset |
| `AccountService` | Reads and updates the account (name, username, UPI ID) and creates accounts |
| `SessionService` | Starts a session by bumping the account's token version, rotates refresh tokens, and ends sessions |
| `SessionVersions`, `AccessGate` | Cache each account's current token version in the store, and check every access token against it, so an old device is refused at once |
| `OtpService` | Sends and checks 6 digit email codes with expiry, attempt limits and resend cooldowns |
| `UsernameIndexService` | Keeps every username in a prefix tree for instant checks and suggestions, synced between API instances over Redis |
| `GoogleAuthService` | Signs in with a verified Google ID token, links Google to an existing account with the same email, or starts Google sign up |
| `GuestMergeService` | Moves trips joined as a guest before accounts existed into the new account |
| `PeopleService` | Searches accounts by username prefix or exact email for the invite sheet, marked if already on the trip or already invited |
| `InvitationService` | Sends, cancels, accepts and declines trip invites, with limits on repeats, and counts a join by code as accepting a waiting invite |
| `NotificationService` | Stores notifications, pages through them, keeps the unread count, marks them read and pushes new ones to the person's account room |
| `ExitedMembersGuard` | Wraps every write that could move money and refuses it if it would change the balance of someone who exited the trip |
| `RetentionService` | Deletes trips 90 days after they end, and notifications and finished invites after 90 days |
| `TripService` | Lists my trips and my trip history, creates a trip with its start and end stops, edits details, closes and reopens, deletes a settled trip and lets a settled member exit |
| `InviteService` | Join preview by code, joining as a new person, claiming a spot someone added, and email invites |
| `MemberService` | Adds people who are not on the app, edits names, join and leave days and roles with a version check, and rejoin. People who exited cannot be edited |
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
2. `helmet` for security headers, `X-Robots-Tag: noindex, nofollow` on every response so search engines leave the API out, and `x-powered-by` removed.
3. CORS limited to `CORS_ORIGINS`, with credentials allowed for the refresh cookie and preflight responses cached for 10 minutes.
4. `compression`, which gzips responses for clients that accept it.
5. JSON bodies up to 200 kB.
6. `authenticate`, which reads a Bearer access or demo token if present, checks the account's token version, and sets `req.userId`. An expired token is reported as `TOKEN_EXPIRED` and a token from a replaced session as `SESSION_REVOKED`.
7. Rate limits: 120 requests per minute on the live username check and user search, 40 per 10 minutes on the rest of `/api/auth`, 20 per 10 minutes on `/api/demo`, and 600 per minute on the rest of `/api`. Email codes have their own limits, described under [Accounts and sessions](#accounts-and-sessions).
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
| 401 | `UNAUTHORIZED` | No token, an invalid token, a wrong password or code, or the user no longer exists |
| 401 | `TOKEN_EXPIRED` | The 15 minute access token has run out. The client refreshes it and retries once |
| 401 | `SESSION_REVOKED` | The account signed in on another device, signed out, or changed its password |
| 403 | `FORBIDDEN` | Not a member of the trip, or the action needs an admin |
| 404 | `NOT_FOUND` | The trip, person, stop or expense does not exist |
| 404 | `ACCOUNT_NOT_FOUND` | No account for that username or email. The sign in page sends the person to sign up |
| 409 | `CONFLICT` | Someone else changed the same thing first, a name was already claimed, a username or email is taken, or a trip is not settled yet |
| 413 | `BAD_REQUEST` | Body larger than 200 kB |
| 423 | `LOCKED` | The trip is closed |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL` | Anything unexpected. Details are logged, never sent |
| 503 | `EMAIL_UNAVAILABLE` | The server has no SMTP settings, so it cannot send codes or invites |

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
  trips ||--o{ trip_invitations : "invites"
  users ||--o{ trip_invitations : "receives"
  users ||--o{ notifications : "gets"
  trips |o--o{ notifications : "about"

  users {
    text id PK
    text name
    text username UK
    text email UK
    text password_hash
    text google_id UK
    boolean email_verified
    int token_version
    text refresh_hash
    text refresh_prev_hash
    timestamptz refresh_expires_at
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
    timestamptz exited_at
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
  trip_invitations {
    text id PK
    text trip_id FK
    text inviter_user_id FK
    text inviter_name
    text invitee_user_id FK
    timestamptz active_from
    text status
    timestamptz expires_at
    timestamptz responded_at
  }
  notifications {
    text id PK
    text user_id FK
    text type
    text trip_id FK
    text trip_name
    text actor_name
    text subject
    bigint amount_minor
    text invitation_id FK
    timestamptz read_at
    timestamptz created_at
  }
```

Notes on the model:

- **Money** is stored as whole minor units (paise, cents) in `bigint` columns, so there are no floating point errors. Each currency knows its number of decimals, and yen has none.
- **Accounts** live on the `users` row. Username, email and Google ID each have a unique index. Passwords are stored only as scrypt hashes. `token_version` goes up on every sign in, which ends the older session. The refresh token is stored only as a SHA-256 hash, with the previous hash kept for 30 seconds so two tabs refreshing at once both succeed. Demo personas and older guest users have no username or email.
- **Exiting.** `members.exited_at` marks someone who exited the trip. The row stays so past expenses keep their name, but the person loses access and the trip leaves their lists. Migration `0002` turned the older hidden flag into this column.
- **Invitations** have a status of `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED` or `EXPIRED`, and expire after 30 days. A partial unique index on `(trip_id, invitee_user_id)` where the status is `PENDING` allows only one waiting invite per person per trip.
- **Notifications** copy the trip name, the actor's name and any amount when they are written, so they still read correctly after a trip is renamed or deleted. `trip_id` and `invitation_id` are set to null when those rows go.
- **Members and users are separate.** A member belongs to one trip. `user_id` is empty for someone added by the group who is not on the app, and is filled in when that person claims their spot. A unique index on `(trip_id, user_id)` stops one user joining a trip twice.
- **Member periods** let one person have several stretches on a trip, such as leaving on Day 3 and rejoining on Day 5. An empty `active_until` means until the end.
- **Participants** have a `kind`: `SELECTED` for a custom split, `EXCLUDED` to leave someone out of an everyone split, and `FORCED_IN` to charge someone who was not on the trip at the time. Only an admin can add a `FORCED_IN` row. `weight` holds shares, and `exact_minor` holds exact amounts.
- **Soft deletes** on stops, expenses and transfers (`deleted_at`) make Undo possible and keep history intact.
- **Version columns** count edits. Edits to trips, people, stops and expenses must send the version they started from.
- **Order keys** on stops are fractional index strings, described below.
- **Indexes** cover the join code (unique), username, email and Google ID (unique), each trip's expenses by time, activity by time, and demo trips by last update for cleanup.

## API reference

All routes are under `/api`. Everything except `health`, the `auth` routes, `demo/start` and the join preview needs `Authorization: Bearer <token>`. Every trip route checks that the caller is a member of that trip. `/auth/refresh` and `/auth/logout` read the refresh cookie and need the `X-TripSplit-Client: web` header, which a plain form on another site cannot send.

| Method | Path | Who | Returns |
| --- | --- | --- | --- |
| GET | `/health` | Anyone | `{ ok: true, time }`, used by the Render health check |
| GET | `/auth/username?username=` | Anyone | Whether a username is free, the reason if not, and free suggestions |
| POST | `/auth/signup` | Anyone | Checks the username, email and password, and emails a 6 digit code |
| POST | `/auth/signup/verify` | Anyone | Creates the account from the code and starts a session |
| POST | `/auth/login` | Anyone | Signs in with a username or email and a password |
| POST | `/auth/otp` | Anyone | Emails a code to sign in or to reset a password |
| POST | `/auth/otp/verify` | Anyone | Signs in with an emailed code |
| POST | `/auth/google` | Anyone | Signs in with a Google ID token, or returns a sign up ticket when there is no account |
| POST | `/auth/google/signup` | Anyone | Finishes Google sign up with a username |
| POST | `/auth/password/verify` | Anyone | Exchanges a reset code for a short-lived reset ticket |
| POST | `/auth/password/reset` | Anyone | Sets a new password, signs in and signs out every other device |
| POST | `/auth/refresh` | Refresh cookie | A new access token, with the refresh token rotated |
| POST | `/auth/logout` | Refresh cookie | Ends the session and clears the cookie |
| GET | `/me` | Signed in | My account |
| PATCH | `/me` | Signed in | Update my name, username or UPI ID |
| GET | `/me/trips` | Signed in | My trip history with balances, whether each can be removed, and when it will be cleaned up |
| GET | `/users/search?q=&tripId=` | Signed in | People by username prefix or exact email, marked if already on the trip or already invited (`invitationId`) |
| GET | `/invitations` | Signed in | My invites that are waiting for an answer |
| POST | `/invitations/:invitationId/accept` | Invitee | Join the trip from the day in the invite. `201` when you join, `200` if you were already in |
| POST | `/invitations/:invitationId/decline` | Invitee | Decline the invite. The sender is told |
| GET | `/notifications?cursor=` | Signed in | My notifications, newest first, 20 at a time, with the unread count and the next cursor |
| GET | `/notifications/unread` | Signed in | `{ unread }` |
| POST | `/notifications/read` | Signed in | Mark the given notification IDs as read |
| POST | `/notifications/read-all` | Signed in | Mark everything as read |
| POST | `/demo/start` | Anyone | A new demo trip with four personas and their tokens |
| GET | `/trips` | Signed in | My trips with totals and my balance |
| POST | `/trips` | Signed in | Create a trip. Returns its snapshot |
| GET | `/trips/:tripId` | Member | Trip snapshot |
| PATCH | `/trips/:tripId` | Admin | Edit trip details (versioned) |
| DELETE | `/trips/:tripId` | Member | An admin deletes a settled trip for everyone. A member with a zero balance exits it |
| POST | `/trips/:tripId/exit` | Member | Exit the trip once your own balance is zero. An admin needs another admin on the trip first |
| POST | `/trips/:tripId/close` | Admin | Close and lock the trip |
| POST | `/trips/:tripId/reopen` | Admin | Reopen the trip |
| GET | `/trips/:tripId/report` | Member | Totals, categories, days, plan and debt counts |
| GET | `/join/:code` | Anyone | Trip preview and the people who can be claimed |
| POST | `/join/:code` | Signed in | Join as a new person or claim a spot |
| POST | `/trips/:tripId/invites/email` | Member | Email an invite link to an address with no account |
| POST | `/trips/:tripId/members` | Member | Add someone who is not on the app |
| POST | `/trips/:tripId/invitations` | Member | Invite an account from a chosen day. They join only if they accept |
| DELETE | `/trips/:tripId/invitations/:invitationId` | Sender or admin | Cancel a waiting invite |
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

Every route that changes a trip returns the new `TripSnapshot`, which also lists the invites still waiting for an answer. While a trip is closed, joining and every change to people, stops, expenses and payments is refused with `423 LOCKED`. Adding an expense participant with kind `FORCED_IN` (Include anyway) needs an admin, and a member gets `403 FORBIDDEN`.

## Realtime

Socket.io runs on the same port as the API. The client sends its access or demo token in the handshake (`auth.token`), and connections without a valid, current token are refused.

| Direction | Event | Payload | Meaning |
| --- | --- | --- | --- |
| Client to server | `trip:watch` | `tripId`, ack | Join the trip's room. The server checks membership first and replies `{ ok, error? }` |
| Client to server | `trip:unwatch` | `tripId` | Leave the room |
| Server to client | `trip:changed` | `{ tripId, type, actorMemberId, at }` | Something changed. `type` is one of the activity types such as `EXPENSE_ADDED` |
| Server to client | `presence` | `{ tripId, memberIds }` | Who has the trip open right now |
| Server to client | `account:trip` | `{ tripId, tripName, change, byName }` | You joined a trip, exited one, or a trip you were in was deleted. Your trip list updates, and an open trip page you can no longer see closes |
| Server to client | `notification:new` | `{ notification, unread }` | A new notification. The bell count and the list update and a toast shows it |
| Server to client | `notification:sync` | `{ unread }` | Notifications were read, or an invite changed, in another tab or by someone else |
| Server to client | `session:revoked` | `{ reason, at }` | This session ended because the account signed in elsewhere, signed out or changed its password. The socket is then closed |

- Each trip has a room named `trip:<id>`, and each account has a room named `user:<id>` for `account:trip`, notifications and `session:revoked`.
- When someone exits a trip, the server takes their sockets out of that trip's room at once, so they stop getting its changes and drop out of presence.
- Presence counts connections per member, so a person with two tabs open stays online until both close.
- The client waits 120 ms after a `trip:changed` event before refetching, so a burst of changes causes one request. It shows "Name just made a change" only for other people's changes.
- When the connection drops, a Reconnecting label appears. On reconnect the client watches the trip again and refetches.
- Event names and payloads are typed once in `shared/src/realtime.ts` and used by both the server and the client.

## Accounts and sessions

### Signing up and signing in

| Way in | How it works |
| --- | --- |
| Username, email and password | The username is checked while you type. Submitting emails a 6 digit code, and entering it creates the account and signs you in |
| Password | Sign in with your username or email and password. If no account matches, sign up opens with what you typed already filled in |
| Email code | **Email me a code instead** sends a 6 digit code that signs you in without a password |
| Google | Google Identity Services returns a signed ID token. The API checks its signature against Google's published keys, its audience, issuer and expiry, and that the email is verified. A known Google account signs in, an account with the same email gets Google linked to it, and a new person goes to sign up with their name and email filled in and a username suggested |
| Forgot password | A code sent by email gives a short-lived reset ticket. Setting the new password signs you in and signs out every other device |

### Live username check

Every username is held in a prefix tree (trie) in each API instance, loaded from the database at start and kept in step across instances over Redis pub/sub. The sign up field waits for a short pause in typing, then asks `GET /auth/username`, which answers from memory without touching the database. A taken name comes back with free variants, found by walking the tree. Usernames are 3 to 20 lowercase letters, digits, dots and underscores, starting with a letter, and a list of reserved names such as `admin` is refused. The unique index on `users.username` is the final guard if two people claim the same name at the same moment. The tree is `PrefixTrie` in [shared/src/trie.ts](shared/src/trie.ts).

### Access and refresh tokens

| Token | Lifetime | Where it lives | What it does |
| --- | --- | --- | --- |
| Access token | 15 minutes | Browser memory only | An HS256 JWT sent as `Authorization: Bearer` and in the socket handshake. It carries the account's token version |
| Refresh token | 30 days | An httpOnly, Secure cookie named `tripsplit_rt`, sent only to `/api/auth` | Exchanged for a new access token. Every use rotates it, and the server stores only its SHA-256 hash |

The browser refreshes once for all tabs: Web Locks make sure only one tab calls `/auth/refresh` at a time, and a BroadcastChannel shares the new token with the other tabs. A request that fails with `TOKEN_EXPIRED` refreshes and retries once. A short network failure keeps you signed in and tries again 15 seconds later.

### One device at a time

Every sign in increases the account's `token_version`. The current version is cached in Redis, and every request and socket connection is checked against it, so a token from an older session is refused straight away with `SESSION_REVOKED`. At the same moment the hub sends `session:revoked` to the old device's account room and closes its sockets, so the old device shows "You signed in on another device" without a refresh. Signing out and changing a password work the same way.

### Email codes

Codes are 6 digits from `crypto.randomInt`, stored only as an HMAC and valid for 10 minutes. Each code allows 5 tries, a new one can be sent after 60 seconds, and an address gets at most 8 codes an hour. The code and invite emails share one branded HTML layout and each has a plain text copy, in [templates.ts](backend/src/infra/mail/templates.ts).

### Redis

Redis holds the short-lived shared state: cached token versions, email codes and their counters, Google sign up tickets, the username sync channel and the lock that makes sure only one instance runs the hourly cleanup. Without `REDIS_URL` the API uses an in-memory store with the same interface, which is what development and the tests use.

## Inviting people and trip history

### One search box

The invite sheet has one input for both usernames and emails, searched as you type with a short debounce:

| You type | What happens |
| --- | --- |
| `@riy` or `riy` | Usernames starting with `riy` from the prefix tree, with **Invite** next to each one, **Invited** if an invite is waiting, or **On this trip** if they are already in |
| A username nobody has | **Username not found** |
| `riya@exam` | **Keep typing the full email** |
| A full email with an account | That person, ready to invite |
| A full email with no account | **Invite** sends an email with the join link, then shows it as sent with a countdown before it can be sent again |

Inviting an account sends them an invite for the chosen day. They join only when they accept it. The join link and the six-letter code still work for anyone.

### Profile and trip history

`/profile` shows your account and every trip you are part of, upcoming trips first. Each card shows your role, your balance, whether the trip is settled and the date it will be cleaned up.

| Who | Can remove the trip when | What happens |
| --- | --- | --- |
| Admin | Everyone in the trip is settled | The trip is deleted for everyone, and each member gets a toast |
| Member | Their own balance is zero | They exit the trip: it leaves their lists and they lose access, while their name stays on past expenses |

### Cleanup after 90 days

Once an hour the API deletes every trip whose end date is more than 90 days ago, along with notifications older than 90 days and invites that finished more than 90 days ago. A Redis lock makes sure only one API instance runs the sweep.

## Invitations, notifications and exiting

### Invites you accept

Nobody is put on a trip without saying yes:

1. A member searches for someone and taps **Invite**, choosing the day they join from.
2. The person gets a notification and an email that links to their notifications. The trip also appears under **You're invited** on their home page. Until they accept they cannot open the trip.
3. **Accept** adds them from the chosen day, and the sender is told. **Decline** tells the sender too.
4. The sender or an admin can cancel a waiting invite, and the invitee sees it as cancelled.

| Rule | Why |
| --- | --- |
| One waiting invite per person per trip | A database index enforces it, so two taps cannot send two |
| After a decline, the same trip waits 24 hours before inviting that person again | Stops repeated asking |
| Up to 50 waiting invites per trip, and 30 invites a day per sender across email and in-app invites | Limits spam |
| Invites expire after 30 days | Old invites do not stay open forever |
| No invites in demo trips | Real accounts never land in a sandbox |
| Joining with the code while an invite waits counts as accepting it | The sender still hears that it worked |

### Notifications

The bell shows the unread count (99+ at most). The notifications page lists the newest first, 20 at a time, with **Mark all as read**, and invites can be accepted or declined right there. Tapping a notification marks it read and opens the most useful screen, such as Expenses for a new expense or Balances for a payment.

| Notification | Who gets it |
| --- | --- |
| Invite | The person invited |
| Invite accepted or declined | The person who sent it, if they are still on the trip |
| Someone joined | The trip's admins, when someone joins with the code or accepts an invite |
| Someone exited | The trip's admins |
| Expense added | Everyone with a share of it, except the person who added it |
| Payment | The person paid, and the payer when someone else records it for them |
| Trip closed, reopened or deleted | Everyone on the trip except the admin who did it |

Nobody is notified about their own actions, about demo trips, or about trips they exited. New notifications arrive live over the account room. Reading them in one tab updates the count in the others.

### Exiting a trip

A member can exit once their own balance is zero. Exiting takes the trip out of their lists, ends their access and live updates, and tells the admins. Their name stays on past expenses, shown as **Exited**. An admin can exit only when another admin remains. If nobody else on the trip has an account, the admin should delete the trip instead.

Because splits are worked out from the expenses every time, a later change could quietly move money onto someone who already left, for example an everyone split dated during their days, or a new person joining from Day 1. `ExitedMembersGuard` checks the balances of exited people before and after every expense, payment and people change in the same database transaction, and rolls the change back if any of them would move. The app leaves exited people out of new expenses for you. Coming back by invite or with the code restores the same person, with their history.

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
| `account.ts` | Username, email and password rules, reserved names, token lifetimes, the retention date and account DTOs |
| `trie.ts` | `PrefixTrie`: add, remove, exact lookup, prefix search in alphabetical order, and the first free name from a list of candidates |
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
| `/signup` | Create an account with a live username check, an email code, or Google |
| `/login` | Sign in with a password, an email code or Google |
| `/forgot` | Reset a password with an email code |
| `/profile` | My account and the history of all my trips |
| `/notifications` | Invites and trip updates, with accept and decline |
| `/new` | Start a new trip (needs an account) |
| `/j/[code]` | Join a trip from an invite link |
| `/t/[tripId]` | Trip overview |
| `/t/[tripId]/route` | Route planner |
| `/t/[tripId]/expenses` | All expenses with search and filters |
| `/t/[tripId]/balances` | Balances, day replay, settle up and payments |
| `/t/[tripId]/report` | Trip report and closing |
| `/t/[tripId]/people` | People, invite and UPI settings |
| `/robots.txt`, `/sitemap.xml` | Generated from `lib/site.ts` for search engines |

### State and data

- **Session.** `lib/auth.ts` holds the account and the access token in memory in an `AuthStore`, exposed through `useSyncExternalStore`. On load it asks `/auth/refresh` for a token, but only when a `localStorage` flag says this browser was signed in, so a first visit makes no auth request. Refreshes are single flight across tabs (Web Locks), and sign in, sign out and a revoked session reach every tab through a BroadcastChannel. `lib/session.ts` adds the demo store, which keeps every persona's token so switching person swaps the token without a new sign in, and `useSession()` gives pages one view of who is signed in.
- **Account events.** `AccountRealtime` keeps a socket open for the signed in account, so being added to a trip, a deleted trip and a revoked session all arrive without a refresh.
- **Server state.** TanStack Query caches one snapshot per trip and user. `useTripMutation` writes the snapshot that a change returns straight into the cache, refreshes the trip list, and shows a toast. On a conflict or a locked trip it refetches and explains what happened.
- **API client.** `lib/api.ts` is a typed class over `fetch`. Errors become an `ApiError` with the status, code and field messages from the server. A `TOKEN_EXPIRED` answer refreshes the token and retries once, and `SESSION_REVOKED` signs the browser out with a notice.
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

### Search engines

- **One source of truth.** `lib/site.ts` holds the site name, the default title and description, the site address, the list of published pages, and helpers that build each page's metadata, the sitemap and robots.txt.
- **Site address.** `NEXT_PUBLIC_SITE_URL`, then the Vercel production domain, then `http://localhost:3000`. Only the origin is kept, so a trailing slash or path in the setting does no harm.
- **Titles and share cards.** The home page uses a descriptive default title; other pages read as `Page | TripSplit`. Public pages set their own canonical URL, Open Graph and Twitter tags through `pageMetadata`, so a canonical never leaks from the layout into other pages.
- **Kept out of search.** Trip pages, join links, new trip, profile, notifications and password reset get `X-Robots-Tag: noindex, nofollow` from `next.config.ts`. They are not blocked in robots.txt, because a crawler has to fetch a page to see its noindex.
- **Sitemap.** Lists only published public pages, each with its own content date. Add a page to `PUBLISHED_PAGES` when it goes live.
- **Verification.** `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION` add the Search Console and Bing meta tags when set. A DNS-verified domain property needs neither.
- **Analytics events.** `demo_start`, `trip_create`, `sign_up` and `login` go to the GTM data layer.
- **The plan.** The full search plan, from site structure to the content calendar, is in [docs/seo](docs/seo/SEO-STRATEGY.md).

## Security

- **Sessions.** Access tokens are HS256 JWTs valid for 15 minutes, kept in memory and never in `localStorage`, and the verifier only accepts HS256. Refresh tokens live in an httpOnly, Secure cookie scoped to `/api/auth`, are rotated on every use and are stored only as SHA-256 hashes. Refresh and sign out also need the `X-TripSplit-Client` header, which cross-site forms cannot send. In production the API refuses to start without a `JWT_SECRET` of at least 32 characters.
- **One device per account.** A token version checked on every request and socket connection ends an older session at once, and a password reset ends every other session.
- **Passwords and codes.** Passwords are hashed with scrypt and a random salt and compared in constant time. Email codes are stored as HMACs, expire after 10 minutes and are limited in tries and sends.
- **Google.** ID tokens are checked against Google's published RS256 keys, with the audience, issuer, expiry and verified email all checked on the server.
- **Consent.** Nobody can be put on a trip by someone else: an invite waits for the person to accept, and until then they see only the trip name, route, dates and who invited them. People who exited lose access at once, over HTTP and over the socket.
- **Authorisation.** Every trip request and every socket `trip:watch` checks membership in the database. Admin actions and closed trips are enforced in the services, not only hidden in the UI. For example, including someone in an expense outside their dates returns `403` for a member, and the UI offers it only to admins.
- **Input.** Every body is validated with zod. Route parameters are length checked, and bodies are capped at 200 kB.
- **API transport and headers.** helmet headers, a CORS allowlist from `CORS_ORIGINS`, and the same allowlist for Socket.io.
- **Web app headers.** Every page of the Next.js app is served with:

  | Header | Setting |
  | --- | --- |
  | `Content-Security-Policy` | `frame-ancestors 'none'`, and `connect-src` limited to the app itself, the API including its `wss:` socket, Google sign in and Google Analytics |
  | `Strict-Transport-Security` | HTTPS only (HSTS) |
  | `X-Content-Type-Options` | `nosniff` |
  | `Referrer-Policy` | Limits what the browser sends to other sites |
  | `Permissions-Policy` | Turns off browser features the app does not use |
  | `X-Frame-Options` | Stops other sites framing the app, for older browsers |

- **Abuse limits.** Separate rate limits for sign in, the live username check and user search, demo creation and the rest of the API, plus per-address limits on email codes.
- **Invite codes.** Six characters from a 32-letter alphabet without look-alikes (no I, O, 0 or 1), generated with `crypto.randomBytes`, and unique per trip.
- **Errors.** Unexpected errors are logged on the server and the client only sees a generic message.
- **Secrets.** `.env` and `.env.prod` files are ignored by git. Only the `.env.example` files are committed. A malformed `REDIS_URL` stops the API with a message that never repeats the password.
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

**axe-core result:** 0 violations in 20 audits with axe-core 4.14.1 (WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices): home, new trip, join, the six trip screens and the open expense sheet, each at desktop (1440 x 900) and phone (390 x 844) sizes, on a production build. The account screens were audited the same way with 0 violations: sign up, sign in on a phone and with a signed out notice, forgot password on a phone, the invite search results, the profile, the delete trip sheet and the home page with the demo.

## Testing

```bash
npm test
```

There are 461 tests (shared 59, backend 115, client 287), run by Vitest across the three packages:

| Suite | Covers |
| --- | --- |
| `shared/test/engine.test.ts` | A worked sample trip checked against a hand calculation, weighted and exact splits, rejoining, money parsing, trip days across time zones, Held-Karp, place grouping, schemas, including friendly messages for missing fields and the version required on member edits |
| `shared/test/edge-cases.test.ts` | Late joiners, early leavers, forced in, partial splits, uneven amounts, debt cycles, concurrent stop inserts, bookings before and after the trip, exact settlement beating greedy, the greedy fallback |
| `shared/test/demo.test.ts` | The demo trip's dates, charges, a plan of at most three payments, and an itinerary with no warnings |
| `shared/test/account.test.ts` | Username, email and password rules, the sign up and sign in schemas, the 90 day retention date, and the prefix tree: prefix search order, removal and suggestions |
| `backend/test/api.test.ts` | The HTTP API end to end with Supertest against in-memory PGlite: auth, trips, joining and claiming, permissions, stale edits, idempotent retries, delete and undo, people leaving and rejoining, the route, closing, the report and demo cleanup |
| `backend/test/api.test.ts`: *including someone outside their dates* | Only an admin can include someone anyway (`403` for a member), a member can still edit an expense that keeps an admin's choice, and a member cannot add someone anyway on edit |
| `backend/test/api.test.ts`: member versions | Member edits require a version, a stale member edit gets `409 CONFLICT` and the first change is kept, and every write to a person bumps the version |
| `backend/test/api.test.ts`: compression | A large snapshot is gzip compressed when the client accepts it |
| `backend/test/realtime.test.ts` | Sockets without a valid token or with an expired one are refused, changes and presence reach everyone watching a trip, a sign in elsewhere signs the first device out, and the full invite, accept, exit and delete flow arrives live on both sides |
| `backend/test/auth.test.ts` | Sign up with an email code, the live username check, password and email code sign in, Google sign in, linking and sign up, password reset, refresh rotation and reuse, the client header on refresh, one device per account, and moving guest trips into a new account |
| `backend/test/social.test.ts` | User search by username and email, invites that wait for an answer, declining and the 24 hour wait, cancelling, duplicates and expiry, joining by code while invited, email invites, trip history, deleting settled trips, exiting only when settled, keeping exited people settled, coming back, the last admin rule, and the 90 day cleanup |
| `backend/test/notifications.test.ts` | Who is told about joins, expenses, payments, closing and reopening, paging with cursors, marking read, bad input, quiet demo trips and the 90 day cleanup |
| `shared/test/notifications.test.ts` | The wording of every notification, the screen each one opens, invite status labels, and the invite and notification schemas |
| `backend/test/infra.test.ts` | Telling token kinds apart, password hashing, cookie parsing, the memory store with expiry and pub/sub, the Google token verifier and the email templates |
| `backend/test/config.test.ts` | A malformed `REDIS_URL` is refused with a clear message that never repeats the password, and Postgres SSL settings |
| `client/test/*.test.ts` | Unit tests for the browser library in `client/src/lib`: the typed API client, its auth calls, token refresh and retry, the auth store across tabs, the sign up and sign in drafts, safe redirects after sign in, the socket client, the invite search rules, trip history copy, mapping zod issues to form fields and time zone defaults, the session store and demo persona switching, the place catalogue and search, trip day labels, active periods and UPI links, notification links and unread counts, who can exit a trip and which members a new expense can include, the site address, page metadata, the sitemap, robots.txt and the noindex headers, and small helpers |

The backend tests start a real server with an in-memory database, an in-memory store and a mailer that keeps messages in memory, so they need no setup, never touch a real database and never send email. The client tests run in Node with no browser. `npm run typecheck` checks all three packages.

### Coverage

```bash
npm run coverage
```

Coverage is measured by Vitest with the V8 provider in each package. For the client it covers the library code in `client/src/lib`.

| Package | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `shared` (the money and route engine, account rules and the prefix tree) | 91.4% | 86.0% | 88.1% | 91.4% |
| `backend` | 92.0% | 81.7% | 88.7% | 92.0% |
| `client/src/lib` | 89.2% | 98.7% | 95.6% | 89.2% |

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

The API starts on http://localhost:4000 and the app on http://localhost:3000. With no `DATABASE_URL`, the API uses an embedded PGlite database stored in `backend/.data/pglite`, so no database setup is needed. With no `REDIS_URL` it keeps sessions and codes in memory, and with no `SMTP_HOST` it prints each email, including the 6 digit code, in the API terminal instead of sending it.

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

Each package keeps two files next to its committed `.env.example`, and both are ignored by git:

| File | Used for |
| --- | --- |
| `backend/.env`, `client/.env` | Local development. The API reads `backend/.env` when started from the `backend` folder, and Next.js reads `client/.env` |
| `backend/.env.prod`, `client/.env.prod` | The production settings, kept in one place to paste into Render and Vercel. Neither app loads these files itself |

Start by copying `.env.example` to `.env` in each package. Variables already set in the environment win over the file.

| Variable | Where | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend | empty | Postgres connection string. Empty uses PGlite. Use a direct, not pooled, connection |
| `PGLITE_DIR` | backend | `.data/pglite` | Use `memory` for a throwaway database |
| `JWT_SECRET` | backend | dev secret | Required in production, at least 32 characters |
| `CORS_ORIGINS` | backend | any origin | Comma separated list, for example the Vercel URL |
| `PORT` | backend | `4000` | Render sets its own |
| `NODE_ENV` | backend | empty | `production` enforces a real `JWT_SECRET` and Secure cookies |
| `DEMO_TTL_HOURS` | backend | `48` | Idle demo trips are deleted after this |
| `RATE_LIMIT` | backend | on | Set to `off` to disable |
| `REDIS_URL` | backend | empty | `redis://default:password@host:port`, or `rediss://` for TLS. Empty uses an in-memory store, which only suits one instance |
| `APP_URL` | backend | `http://localhost:3000` | The app's address, used for links in emails |
| `GOOGLE_CLIENT_ID` | backend | empty | The OAuth web client ID. Empty turns Google sign in off |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | backend | empty, `587`, `false` | SMTP server for codes and invites. Empty prints emails in development and turns email off in production |
| `MAIL_FROM` | backend | `TripSplit <no-reply@tripsplit.local>` | The sender shown on emails |
| `COOKIE_SAMESITE` | backend | `lax` locally, `none` in production | Use `lax` when the app and the API share a site, such as `tripsplit.ms-sat.live` and `www.tripsplit-api.ms-sat.live` |
| `COOKIE_DOMAIN` | backend | empty | Leave empty so the refresh cookie belongs to the API host only |
| `NEXT_PUBLIC_API_URL` | client | `http://localhost:4000` | Public URL of the API, read at build time |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | client | empty | The same OAuth client ID as the API. Empty hides the Google button |
| `NEXT_PUBLIC_GTM_ID` | client | `GTM-5VZJQS6H` | Google Tag Manager container, loaded only in production builds |
| `NEXT_PUBLIC_SITE_URL` | client | the Vercel production domain, else `http://localhost:3000` | The public address of the app, used for canonical URLs, share cards, the sitemap and robots.txt |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION` | client | empty | Optional site verification tokens for Search Console and Bing Webmaster Tools |

Migrations run automatically when the API starts.

## Deploy

```mermaid
flowchart LR
  U[Browser] -- app --> V[Vercel: Next.js client]
  U -- API and WebSocket --> R[Render: Express API]
  U -- sign in popup --> G[Google Identity Services]
  R --> N[(Neon: Postgres)]
  R --> K[(Redis Cloud)]
  R --> M[Brevo SMTP]
```

**Database.** Create a free Postgres database on Neon and copy its direct connection string.

**Redis.** Create a free database on Redis Cloud, in AWS `us-east-1` to sit close to the API, and build `REDIS_URL` from its public endpoint: `redis://default:<password>@<host>:<port>`.

**Email.** Create an SMTP key on Brevo (or any SMTP provider) and verify the sender address. Render's free plan blocks outgoing mail on ports 25, 465 and 587, so use port `2525` with `SMTP_SECURE=false`.

**Google sign in.** In Google Cloud, create an OAuth client of type Web application. Add `https://tripsplit.ms-sat.live`, `http://localhost:3000` and `http://localhost` as Authorized JavaScript origins. No redirect URI is needed, because the button uses a popup. The client ID goes in both `GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

**API on Render.** Create a Blueprint from this repository. `render.yaml` sets the build command (`npm ci --include=dev && npm run build -w backend`), the start command, the health check at `/api/health`, Node 22 and a generated `JWT_SECRET`, and lists every other variable to fill in. Paste the whole of `backend/.env.prod` into the service's environment. Render's bulk editor replaces the list, so the file carries every variable, including `NODE_VERSION=22` and its own `JWT_SECRET`. Keep that secret the same between deploys, since changing it signs everyone out. The build needs `--include=dev` because `NODE_ENV=production` would otherwise skip esbuild.

**API domain.** Add `www.tripsplit-api.ms-sat.live` as a custom domain on the Render service, with a CNAME record to the service's `onrender.com` host. With the app and the API on the same site, set `COOKIE_SAMESITE=lax`, so the refresh cookie is a first-party cookie and works in Safari, which blocks third-party cookies.

**App on Vercel.** Import the repository as a single project, set the root directory to `client` and keep the Next.js preset. Paste the contents of `client/.env.prod` into the project's environment variables. Vercel installs the npm workspaces from the repository root. `NEXT_PUBLIC_` values are read at build time, so redeploy after changing them.

Then make sure `CORS_ORIGINS` on Render is the Vercel app's address and redeploy the API. Migrations run when the API starts.

## Project structure

```
shared/
  src/            money, split, eligibility, expense, ledger, settle, dsu, route, report, time, schemas, types, realtime, demo, account, trie
  test/           engine, edge cases, demo and account tests
backend/
  src/
    index.ts      entry point and graceful shutdown
    server.ts     HTTP and Socket.io server, demo cleanup timer
    app.ts        Express app and middleware
    container.ts  dependency wiring
    config.ts     environment parsing
    routes/       URL to controller mapping
    controllers/  request handling
    services/     business rules, accounts, sessions, email codes, people search, retention
    core/         tokens, passwords, refresh cookie, auth, errors, error handler, validation
    infra/        key value store (Redis or memory), mailer and email templates, Google verifier
    db/           schema, client, migrator
    mappers/      rows to DTOs
    realtime/     Socket.io hub and presence
    utils/        join codes, activity phrases
  drizzle/        SQL migrations
  test/           API, realtime, auth, social, infrastructure and config tests
  build.mjs       esbuild bundle
client/
  src/
    app/          pages: home, sign up, sign in, forgot password, profile, new trip, join, and the trip screens
    components/
      ui/         design system: Button, Sheet, Field, Avatar, Chip, Pill, layout, feedback, toasts
      auth/       sign up and sign in views, live username field, Google button, account socket
      profile/    account card, profile form, trip history and the delete sheet
      home/       home page sections, the account menu and the demo starter
      route/      route planner: timeline, stop cards, travel mode picker, optimise banner, pure route maths
      trip/       trip shell (sidebar, phone header, tab bar, realtime hook), sheets and charts
        expense/  expense sheet parts: draft, validation, payload, participation, pickers, split editor
        stop/     stop sheet parts: draft, stay duration, day and time fields, place suggestions
        invite/   people search, results, email invites, share link
    lib/          API client, auth store, session and demo store, queries, realtime client, search rules, analytics, places, helpers
  test/           unit tests for the lib folder
docs/             user guide in Markdown and PDF, with screenshots
.github/workflows/  CI: lint, format, type check, tests with coverage, build and audit
eslint.config.mjs ESLint rules for all three packages
render.yaml       Render Blueprint for the API
```

## Design decisions and limits

- **Accounts with usernames.** Accounts let friends add each other by name and keep every trip on any device. Joining still takes under a minute, Google sign in takes one tap, and the demo needs no account at all. Trips from the earlier guest sessions move into an account on sign up.
- **One device at a time.** A new sign in ends the older session at once. This keeps a shared or lost phone from staying signed in, at the cost of not being signed in on a phone and a laptop together.
- **Access tokens in memory, refresh tokens in a cookie.** Script on the page can never read the long-lived token, and a stolen access token stops working within 15 minutes or at the next sign in.
- **A prefix tree for usernames.** Checking a name or listing names by prefix costs time in proportion to the name's length, with no database query while someone types.
- **Whole snapshots instead of patches.** One response shape for every change keeps the client free of merge logic. Trips are small and responses are gzip compressed, so the payload stays small (the demo trip: 16,387 bytes as JSON, 3,609 bytes gzipped (78% smaller)).
- **Events as signals, not data.** Socket events only trigger a refetch, so authorisation lives in the HTTP layer and a lost event cannot corrupt state.
- **One engine in two places.** The server is the source of truth. The browser runs the same code only for previews and replay, so the two cannot drift apart.
- **PGlite for development.** No database to install for local work or tests, and the same SQL and migrations as production Postgres.
- **Single API instance.** Presence and socket rooms are kept in memory. Sessions, email codes, the username index and the cleanup lock already go through Redis, but running several API instances would also need the Socket.io Redis adapter so events reach sockets on every instance.
- **Place search is offline.** The built-in list covers popular Indian destinations. Other places can be typed freely but have no coordinates, so their legs show no distance.
