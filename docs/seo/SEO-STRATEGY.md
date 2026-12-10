# TripSplit SEO strategy

Prepared 10 December 2026. Covers December 2026 to December 2027.

Related files:

- [COMPETITOR-ANALYSIS.md](COMPETITOR-ANALYSIS.md): who already ranks, and where the openings are
- [SITE-STRUCTURE.md](SITE-STRUCTURE.md): URL hierarchy, indexing rules, internal links
- [CONTENT-CALENDAR.md](CONTENT-CALENDAR.md): what to publish, month by month
- [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md): dated tasks in four phases

## The plan in one paragraph

TripSplit is a free web app that plans a group trip's route and splits its costs, with splits that follow who was actually there and a one-tap UPI settle-up. Search for "split expenses" is owned by Splitwise and Tricount, and a new site on a subdomain will not outrank them on head terms in a year. The plan is to win the narrower questions where TripSplit has a better answer than the big apps: fair splits when people join late or leave early, settling by UPI, planning the route and the money in one place, and free tools that show how a trip settles in the fewest payments. Four things carry it: a crawlable marketing site separate from the app, a no-account demo as the main call to action, free calculators built on the engine TripSplit already has, and guides for Indian group trips timed to the travel seasons.

## 1. Discovery

### Product

| Item | Detail |
| --- | --- |
| What it is | Group trip planner: shared route with stops and legs, shared expenses, live balances, settle-up plan, trip report |
| Business type | Free consumer web app (template: SaaS, adapted for a product with no pricing page) |
| Live site | https://tripsplit.ms-sat.live on Vercel (Mumbai edge), API on a separate host |
| Differentiators found in the code | Splits follow each person's trip dates (late joiners and early leavers), fewest-payments settlement, UPI payment links, live multi-user editing, route planning with travel modes and timing warnings, day-by-day balance replay, consent-based invites, 9 currencies with INR first |
| Strongest acquisition asset | A one-click live demo of a finished 4-friend Rajasthan trip, no account needed |
| Existing content to reuse | `docs/user-guide.md` (9 chapters plus FAQ), README sections on the split and settle-up logic, `docs/images` screenshots |

### Audience

1. **Primary: friend groups in India planning a domestic trip.** 18 to 35, phone first, settle with UPI. Typical trips: Goa, Rajasthan, Himachal, Kerala, Coorg, weekend road trips from metros. The pain is the money conversation after the trip, especially when someone joined for two days of five.
2. **Secondary: the organiser.** The person who books the stays, fronts the money and chases payments. Searches before the trip ("Goa trip budget for 4") and after it ("how to split hotel cost different nights").
3. **Tertiary: groups abroad.** Thailand, Dubai, Singapore, Europe trips from India. The currency list already covers THB, AED, SGD, EUR, GBP, USD, AUD and JPY.

### Goals

| Goal | Measured by |
| --- | --- |
| Get found for trip expense splitting questions in India | Non-brand queries in the top 20 (Search Console) |
| Turn search visitors into demo and trip starts | `demo_start` and `trip_create` events from organic sessions (GA4 via the existing GTM) |
| Build enough trust that a group lets the app hold its money records | About, privacy, terms and security pages live; referring domains |
| Be the source AI answers cite for "how to split trip costs fairly" | Mentions in Google AI Overviews, ChatGPT and Perplexity for a fixed query list, checked monthly |

### Constraints

- One developer, assumed 6 to 8 hours a week for SEO and content. The calendar is sized for that, with P3 items that can be dropped.
- No paid tools assumed. Search Console, Bing Webmaster Tools, GA4 and PageSpeed Insights are enough to start.
- Code rules stay in force for every SEO change: TypeScript with no `any`, no code comments, no em dashes, controllers and service classes on the backend, responsive desktop and phone layouts.
- Every number in this plan that is not from the codebase or a cited source is a planning estimate. No keyword volume or authority data was available while writing it (DataForSEO was not connected). Recalibrate in week 8 with real Search Console data.

## 2. Current site assessment

Checked on 10 December 2026 against the live site and the code in `client/src/app`.

| Severity | Finding | Evidence | Fix |
| --- | --- | --- | --- |
| Critical | No robots.txt and no sitemap | `/robots.txt` and `/sitemap.xml` both return 404 | Add `app/robots.ts` and `app/sitemap.ts` |
| Critical | Only one indexable marketing page, with about 250 words | Home has one H1, one H2 ("Why TripSplit") and three H3s; the only internal link is `/new` | Build the marketing site in [SITE-STRUCTURE.md](SITE-STRUCTURE.md) |
| High | Title is just "TripSplit", a name other products also use | `<title>TripSplit</title>`; see the name collision section in [COMPETITOR-ANALYSIS.md](COMPETITOR-ANALYSIS.md) | Descriptive title template, brand entity markup |
| High | Private app pages are indexable | No `noindex` on `/t/*`, `/j/*`, `/profile`, `/notifications`, `/new`, `/forgot`; a made-up join code (`/j/ABCDEFG`) returns 200 | `X-Robots-Tag: noindex` header for those paths |
| High | No canonical URL, no Open Graph or Twitter tags, no share image | None in the live `<head>` | `metadataBase`, `alternates.canonical`, `openGraph`, `opengraph-image` |
| High | No trust pages | No about, privacy, terms or contact routes; no footer | Add them in Phase 1. Google sign-in also needs a privacy policy URL on the OAuth consent screen |
| Medium | No structured data | 0 JSON-LD blocks | Organization, WebSite, SoftwareApplication on the home page |
| Medium | Home page is a client component | `'use client'` at the top of `app/page.tsx`; it prerenders, but all of it hydrates | Server-render the marketing sections, keep session-dependent parts as client islands |
| Medium | Domain is a subdomain of a personal domain | `tripsplit.ms-sat.live` | Decide the long-term domain before link building (section 4) |
| Low | API host answers crawlers with JSON and has no robots.txt | `GET /` returns `{"name":"TripSplit API","status":"ok"}`; `/robots.txt` is 404 | `X-Robots-Tag: noindex` on every API response |
| Low | `lang="en"` | Root layout | `en-IN`, matching the audience |
| Good | Fast, secure delivery | Vercel cache HIT from the Mumbai edge, HSTS, a strict CSP, `next/font` with `display: swap` | Keep |
| Good | Prerendered HTML | The home route builds as static, so crawlers get its text without running JavaScript | Keep the marketing site static |

## 3. Positioning and keyword themes

Search volumes below are not measured. Validate each theme in Google Keyword Planner (free with a Google Ads account) and in Search Console once pages are live. The priority comes from how well TripSplit can answer the query, not from guessed volume.

| Theme | Example queries | Intent | Where TripSplit stands | Priority |
| --- | --- | --- | --- | --- |
| Fair splits by dates | split expenses when someone joins the trip late; split hotel cost for different nights; trip expense split for people who left early | Problem | The engine does this automatically. The splitters checked make you exclude people by hand, expense by expense | P1 |
| Settle in fewest payments | how to settle group expenses; minimum payments to settle debts; who owes whom calculator | Problem, tool | Built into the shared engine. Splitwise has a similar setting, so the edge is a clear explainer and a working calculator | P1 |
| Splitwise alternatives | splitwise alternative; splitwise alternative india; splitwise daily limit; free splitwise alternative without limit | Comparison | Free with no daily cap. Splitwise's App Store listing says free accounts get four new expenses a day. Tricount already targets this from an India page | P1 |
| Trip expense app | trip expense splitter; group trip expense tracker app; split bills with friends on trip | Commercial | Head terms owned by big apps. Aim for long-tail versions and the India modifier | P2 |
| UPI settle-up | collect money from friends UPI trip; split bill UPI link; trip money settle UPI | Problem | One-tap UPI links with the amount filled in | P2 |
| Route plus money | group trip planner with expense split; road trip planner India friends | Commercial | Few products do both. Wanderlog does both, but no UPI settle-up was found | P2 |
| Indian group trip guides | goa trip plan for friends budget; rajasthan road trip itinerary; manali trip budget for 4 friends | Informational | Top of funnel. Wins only with real worked costs and the demo | P2 |
| Calculators | trip budget calculator; fuel cost split calculator; per person trip cost calculator | Tool | Can be built on the existing shared package with little backend work | P1 |
| Brand | tripsplit; tripsplit login | Navigational | Shared with other "TripSplit" products, so entity markup and consistent naming matter | P1 |

### Messaging to repeat across pages

- "Splits follow who was actually there." (dates-based fairness)
- "Settle the whole trip in the fewest payments." (fewest payments)
- "Pay by UPI in one tap, with the amount filled in." (India)
- "Try a finished trip first. No account needed." (demo)
- "Free, with no daily limit on expenses." (comparison hook. Keep it true: re-check before each launch)

## 4. Domain and brand decision (make it in Phase 1)

The subdomain works for a hackathon. For search it has two costs: the brand looks like a side project, and every link earned now belongs to a host that may change later. A move costs less before there are links to carry.

| Option | Pros | Cons |
| --- | --- | --- |
| A. Own domain now (for example a `.in` or `.app` name; check availability) and 301 the subdomain to it | Trust, a memorable brand, links accrue to the final home | A domain fee, a DNS and Vercel change, Google OAuth origins and cookies to update |
| B. Stay on `tripsplit.ms-sat.live` | No work | Weaker trust, harder to own the brand results, a costly move later |

**Recommendation: option A, in week 1 or 2, before any outreach.** If the move happens, plan for: Vercel domain, `APP_URL` and CORS on the API, Google OAuth authorised origins, `COOKIE_DOMAIN`, email links, 301 redirects from the old host, and a Search Console change of address.

Because other apps also use the name "TripSplit", use one consistent brand string everywhere and describe it the same way each time ("TripSplit, the group trip planner that splits costs fairly"). The Organization markup should list every profile you control in `sameAs`.

## 5. Technical foundation

Full URL and indexing rules are in [SITE-STRUCTURE.md](SITE-STRUCTURE.md). In summary:

### Crawling and indexing

- `app/robots.ts`: allow everything and point to the sitemap. Blocking app paths in robots.txt is not enough, because Google then cannot see their `noindex`. Use the header instead.
- `X-Robots-Tag: noindex` from `next.config.ts` headers for `/t/:path*`, `/j/:path*`, `/profile`, `/notifications`, `/new`, `/forgot`.
- `app/sitemap.ts`: only canonical, indexable, 200-status marketing pages, with `lastModified` from each page's content date.
- API host: send `X-Robots-Tag: noindex` on every response.

### Metadata

- Root layout: `metadataBase`, a title template such as `%s | TripSplit`, and a default title that says what the product is ("TripSplit: group trip planner and expense splitter").
- Every marketing page: its own title (55 to 60 characters), description (140 to 160 characters), canonical, Open Graph and Twitter card.
- Default share image: `app/opengraph-image.png` at 1200x630. Join links get shared in WhatsApp, so keep the join page preview generic ("You are invited to a trip on TripSplit"), never the trip name or members.

### Schema plan by page type

Render JSON-LD in the page or layout as Next's JSON-LD guide shows, with `<` replaced by `<`.

| Page type | Schema | Notes |
| --- | --- | --- |
| Home | Organization, WebSite, SoftwareApplication | SoftwareApplication with `applicationCategory: FinanceApplication`, `operatingSystem: Web`, and `offers` at price 0 in INR. Add `aggregateRating` only from real, visible reviews |
| Feature pages | WebPage, BreadcrumbList; reference the home SoftwareApplication by `@id` | |
| Compare pages | Article, BreadcrumbList | Visible FAQ is fine for readers. Do not count on FAQ rich results; Google no longer shows them for sites like this |
| Guides | BlogPosting with a named author (Person) and `datePublished`/`dateModified`, BreadcrumbList | |
| Tools | WebApplication, BreadcrumbList | |
| Help articles | TechArticle, BreadcrumbList | Skip HowTo markup, which no longer gets rich results |
| About | AboutPage, Organization, Person (the maker) | |

### Core Web Vitals targets (75th percentile, mobile)

| Metric | Target | Notes |
| --- | --- | --- |
| LCP | at most 2.5 s | Server-render hero text; the hero preview is already hidden on small screens |
| INP | at most 200 ms | Hydrate only the islands that need the session; keep GTM `afterInteractive` |
| CLS | at most 0.1 | Fixed sizes for screenshots and the demo preview |
| TTFB | at most 0.8 s | Static marketing pages from the edge cache already meet this |

A low-traffic origin will not have field data in CrUX for a while. Use Lighthouse lab runs on each release until it does.

### AI search readiness (GEO)

- Open each feature and guide page with a two or three sentence answer that can be quoted on its own ("TripSplit splits each expense only among the people who were on the trip that day...").
- Put comparisons in real HTML tables with dated, sourced facts.
- Publish original material no one else has: worked examples from the demo trip, how many payments the fewest-payments plan saves on typical trips, the paisa-exact rounding rule.
- Allow AI crawlers in robots.txt by default (GPTBot, ClaudeBot, PerplexityBot, Google-Extended). Revisit if you would rather not be used for training.
- `llms.txt` is optional. Google ignores it, and it costs little to add later.
- Register the site with Bing Webmaster Tools, whose index also feeds several AI assistants.

### Mobile first

The audience is on phones and the app already has phone layouts. The marketing pages follow the same rules: pointer cursors, the custom scrollbar, readable 15 to 17 px body text, and tap targets of at least 44 px.

## 6. Content strategy summary

Full schedule in [CONTENT-CALENDAR.md](CONTENT-CALENDAR.md).

| Page type | Count by month 12 | Purpose |
| --- | --- | --- |
| Core and trust pages | 7 | Home, demo, about, privacy, terms, contact, security |
| Feature pages | 5 | Commercial queries; each links to the demo |
| Compare pages | 5 | Bottom of funnel; the highest-converting page type |
| Use-case pages | 4 | Road trips, college trips, bachelor trips, office offsites |
| Free tools | 3 | Settle-up calculator, trip budget calculator, fuel cost splitter; these earn links |
| Guides | About 20 (17 if every P3 is dropped) | Problem and seasonal queries, about 2 a month |
| Help articles | 10 | Ported from `docs/user-guide.md`; long-tail "how do I" queries |
| Route guides | 10, then up to 30 if they pass the quality gate | Hand-written route pages with worked costs |

Quality bar for every page: it must show something only TripSplit can show. That can be a worked example from the demo trip, a screenshot of the real UI, the engine's actual output, or a dated comparison. No page goes live just to fill a slot.

### E-E-A-T plan

- **Experience:** worked examples with real numbers from the Rajasthan demo trip. A "Behind the build" series on how the split and settle-up logic works.
- **Expertise:** a named author on every guide, with a short bio and links to the public GitHub profile and repository (if it stays public). Engineering explainers show the method, not just claims.
- **Authority:** links from directories, Product Hunt, AlternativeTo, engineering write-ups and travel communities (section 7).
- **Trust:** privacy policy, terms, contact, and a short security page covering what the README already documents (consent-based invites, one device at a time, email codes). Show the "last updated" date on every comparison page.

## 7. Link building for one person with no budget

In order of effort to return:

1. **Listings:** AlternativeTo (listed as an alternative to Splitwise and Tricount), Product Hunt, SaaSHub, Indie Hackers. Fill in every field and link the demo.
2. **Engineering write-ups:** "How we settle a trip in the fewest payments" and "Splitting money fairly to the paisa", on your own `/guides` first, then cross-posted to dev.to and Hashnode with a canonical link back. A "Show HN" post for the settle-up calculator.
3. **The repository:** if it stays public, its README links to the site and the demo.
4. **The calculators:** an embeddable settle-up calculator widget that carries a credit link.
5. **Communities:** answer real questions in Indian travel communities and Quora threads about splitting trip costs. Follow each community's self-promotion rules; link the free calculator, not the signup.
6. **Outreach in Phase 4:** college travel and trekking clubs, Indian travel bloggers who publish trip budgets (offer the calculator or an embedded breakdown), and Indian tech media for the build story.

## 8. KPI targets

Baselines are not measured yet. Connecting Search Console and GA4 is a week 1 task, and the numbers below are planning targets to recalibrate at week 8 with real data. The milestones count from 14 December 2026.

| Metric | Baseline | 3 months (mid March 2027) | 6 months (mid June 2027) | 12 months (mid December 2027) |
| --- | --- | --- | --- | --- |
| Organic clicks per month (Search Console) | Not measured; expected near 0 | 50 | 300 | 1,500 |
| Organic impressions per month | Not measured | 5,000 | 30,000 | 150,000 |
| Non-brand queries ranking in the top 20 | Not measured; expected 0 | 10 | 50 | 150 |
| Indexed pages (Search Console Pages report) | Not measured; expected 1 to 3 | 20 | 40 | 70 |
| Referring domains (used instead of Domain Authority, which is a third-party score) | Not measured; expected under 5 | 10 | 25 | 60 |
| Core Web Vitals, mobile (lab until field data exists) | Not measured | All three good on every marketing template | Good in field data if CrUX has it | Good in field data |
| Demo starts from organic per month | Not measured | 20 | 100 | 400 |
| Trips created from organic per month | Not measured | 5 | 30 | 120 |

### Measurement setup (week 1)

- Search Console: a domain property if you control DNS for the final domain, otherwise a URL-prefix property. Submit the sitemap.
- Bing Webmaster Tools: import from Search Console.
- GA4 through the existing GTM container: events `demo_start`, `trip_create`, `sign_up`, `login`, and `calculator_use` once the first calculator ships, reported by landing page.
- A spreadsheet of 20 target queries, checked monthly in Search Console and in Google AI Overviews, ChatGPT and Perplexity.

## 9. Success criteria by phase

| Phase | Done when |
| --- | --- |
| 1. Foundation (14 Dec 2026 to 10 Jan 2027) | Robots, sitemap, metadata, schema and noindex rules live; trust pages live; domain decided; Search Console and GA4 collecting; home rewritten |
| 2. Expansion (11 Jan to 7 Mar 2027) | 5 feature pages, 3 compare pages, the help centre, 5 guides and the first tool live and indexed; 5 listings published |
| 3. Scale (8 Mar to 30 May 2027) | All 3 tools, use-case pages, the India roundup, and 7 more guides; 25 referring domains; CWV good on every template |
| 4. Authority (June to December 2027) | 10 route guides pass the quality gate; a quarterly comparison refresh; outreach running; 12-month KPIs reviewed and the next year planned |

## 10. Resources and dependencies

| Need | Detail |
| --- | --- |
| Time | 6 to 8 hours a week. Phase 1 is mostly code and adds up to about 30 to 35 hours, so it needs the holiday weeks or one extra week |
| Money | A domain registration if option A is chosen. Everything else is free |
| Skills | Next.js metadata files, server components, MDX or typed content files, simple illustration and screenshot work |
| Depends on | The demo staying reliable (it is the main call to action); the API answering quickly on the first request after a quiet period (if the hosting plan sleeps when idle, the first demo start is slow, so check this); the shared engine being importable in the browser for the calculators |

## 11. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| The name "TripSplit" is shared with other apps | Certain | Brand queries split across products | One consistent brand string, Organization `sameAs`, descriptive titles, own domain |
| Domain moves after links are earned | Medium | Lost or slower-moving signals | Decide in Phase 1, before outreach |
| Comparison claims go stale (for example Splitwise's daily cap) | High | Trust and legal exposure | Cite the source and date on the page; recheck every quarter; never claim what cannot be verified |
| Thin programmatic route pages | Medium | A site-wide quality hit | Hand-written pages only, at most 10 at first, expand only if they earn impressions |
| Marketing pages rendered on the client | Low once fixed | Weak crawling and slow INP | Server components for all marketing routes |
| Private trip data leaks into search or share previews | Low | Serious privacy harm | Noindex headers, generic share images for join links, no trip data on public pages |
| Publishing time runs out | High | The calendar slips | P1, P2 and P3 tags; drop P3 first; reuse the user guide and README |
| The demo or API is slow or down | Medium | Organic visitors bounce | Uptime check on the demo start endpoint; a warm-up ping if the host sleeps |
