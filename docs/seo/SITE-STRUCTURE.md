# TripSplit site structure

Prepared 10 December 2026. See [SEO-STRATEGY.md](SEO-STRATEGY.md) for the reasons behind it.

The idea: a small, static, server-rendered marketing site sits in front of the app. Every marketing page leads to the live demo or a new trip. The app's own pages stay out of the index.

## URL hierarchy

Phase numbers show when each page goes live. See [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md).

```
/                                        Home                                     P1
/demo                                    About the demo trip, opens it             P1
/features                                Features hub                              P2
  /features/split-trip-expenses          Equal, shares, exact, exclusions          P2
  /features/fair-split-by-dates          Late joiners and early leavers            P2
  /features/settle-up-with-upi           Fewest payments and UPI links             P2
  /features/trip-route-planner           Stops, legs, travel modes, warnings       P2
  /features/plan-together-live           Live editing, presence, invites           P2
/compare                                 Compare hub                               P2
  /compare/splitwise-alternative         For people leaving Splitwise              P2
  /compare/tripsplit-vs-splitwise        One-to-one                                P2
  /compare/tripsplit-vs-tricount         One-to-one                                P2
  /compare/tripsplit-vs-wanderlog        One-to-one                                P3
  /compare/best-trip-expense-apps-india  Honest roundup, competitors included      P3
/tools                                   Tools hub                                 P2
  /tools/settle-up-calculator            Who owes whom, fewest payments            P2
  /tools/trip-budget-calculator          Per-person cost by days and category      P3
  /tools/fuel-cost-splitter              Road trip fuel and tolls per person       P3
/use-cases                               Use-case hub                              P3
  /use-cases/road-trips
  /use-cases/college-trips
  /use-cases/bachelor-trips
  /use-cases/office-offsites
/guides                                  Guides hub (the blog)                     P2
  /guides/{slug}                         About 2 a month, see CONTENT-CALENDAR.md  P2+
/routes                                  Route guides hub                          P4
  /routes/{from}-to-{to}                 Hand-written, quality gated               P4
/help                                    Help centre, from docs/user-guide.md      P2
  /help/getting-started
  /help/finding-your-way-around
  /help/adding-expenses
  /help/planning-the-route
  /help/people-on-the-trip
  /help/balances-and-settling-up
  /help/report-and-closing-a-trip
  /help/using-tripsplit-on-your-phone
  /help/working-together
  /help/common-questions
/about                                   Who makes it and why                      P1
/privacy                                 Privacy policy                            P1
/terms                                   Terms of use                              P1
/contact                                 How to reach you                          P1
/security                                What protects accounts and trips          P2
```

URL rules:

- Lowercase, hyphenated, no trailing slash, no dates in URLs.
- Slugs describe the question, not the campaign (`/guides/split-hotel-cost-different-nights`, not `/guides/blog-post-7`).
- Hubs are real pages with an intro and links to every child, not bare lists.
- If a page moves, add a 301 in `next.config.ts` `redirects()` the same day.

## Indexing rules for every route

| Route | Index | In sitemap | How |
| --- | --- | --- | --- |
| Marketing pages above | Yes | Yes | Canonical to self |
| `/login`, `/signup` | Yes (people search "tripsplit login") | No | Canonical to self |
| `/forgot` | No | No | `X-Robots-Tag: noindex` |
| `/new` | No | No | `X-Robots-Tag: noindex` |
| `/profile`, `/notifications` | No | No | `X-Robots-Tag: noindex` |
| `/t/*` (every trip page) | No | No | `X-Robots-Tag: noindex` |
| `/j/*` (join links) | No | No | `X-Robots-Tag: noindex`, and a generic share image with no trip details |
| API host, every path | No | No | `X-Robots-Tag: noindex` |

Do not also block these paths in robots.txt. A blocked page can still be indexed from links, and Google cannot see a `noindex` on a page it is not allowed to fetch.

## Page inventory

| URL | Target theme | Page type | Schema | Main call to action | Links out to |
| --- | --- | --- | --- | --- | --- |
| `/` | trip expense splitter, group trip planner | Home | Organization, WebSite, SoftwareApplication | Try the live demo | Every hub, `/demo`, top 3 guides |
| `/demo` | trip expense split example | Landing | WebPage, BreadcrumbList | Open the demo | Features hub, settle-up feature |
| `/features/fair-split-by-dates` | split expenses when someone joins late | Feature | WebPage, BreadcrumbList | Try the demo | Its guide, the hotel nights guide, the compare pages |
| `/features/settle-up-with-upi` | settle group expenses, UPI split | Feature | WebPage, BreadcrumbList | Try the demo | Settle-up calculator, the fewest payments guide |
| `/features/split-trip-expenses` | split trip expenses app | Feature | WebPage, BreadcrumbList | Start a trip | Fair split, settle-up |
| `/features/trip-route-planner` | group trip route planner | Feature | WebPage, BreadcrumbList | Start a trip | Route guides, road trip use case |
| `/features/plan-together-live` | plan a trip with friends online | Feature | WebPage, BreadcrumbList | Start a trip | Help: working together |
| `/compare/splitwise-alternative` | splitwise alternative india | Compare | Article, BreadcrumbList | Try the demo | One-to-one compare pages, fair split feature |
| `/compare/tripsplit-vs-{name}` | tripsplit vs {name} | Compare | Article, BreadcrumbList | Try the demo | Compare hub, the relevant features |
| `/tools/settle-up-calculator` | who owes whom calculator | Tool | WebApplication, BreadcrumbList | Save this as a trip | Settle-up feature, the fewest payments guide |
| `/tools/trip-budget-calculator` | trip budget calculator per person | Tool | WebApplication, BreadcrumbList | Plan this trip | Route guides, use cases |
| `/tools/fuel-cost-splitter` | fuel cost split calculator | Tool | WebApplication, BreadcrumbList | Plan this road trip | Road trip use case, route guides |
| `/guides/{slug}` | one question each | Guide | BlogPosting, BreadcrumbList | Context-specific | 1 feature page, 1 tool, 2 related guides |
| `/routes/{from}-to-{to}` | {from} to {to} road trip cost for friends | Route guide | Article, BreadcrumbList | Plan this route | Route planner feature, fuel splitter |
| `/help/{slug}` | how do I ... in TripSplit | Help | TechArticle, BreadcrumbList | Open the app | Next and previous help articles |
| `/about` | tripsplit | About | AboutPage, Organization, Person | Try the demo | Security, contact |

## Internal linking

Hub and spoke, with each spoke tied to the product.

```
                    Home
     ┌────────┬─────┼──────┬────────┬────────┐
 Features  Compare  Tools  Guides  Use cases  Help
     │        │       │       │        │
     └────────┴───────┴───┬───┴────────┘
                          │
                    /demo  and  /new
```

Rules:

1. Every page links up to its hub and the home page through the breadcrumb.
2. Every guide links to exactly one feature page (the one that solves its problem), one tool if relevant, and two related guides.
3. Every feature page links to the guides that point to it, so the authority flows both ways.
4. Compare pages link to the feature pages that prove each claim.
5. Anchor text describes the target ("split costs by who was there"), never "click here".
6. Header navigation: Features, Compare, Tools, Guides, plus a "Try the demo" button. Signed-in users also see "Your trips".
7. Footer: every hub, About, Security, Privacy, Terms, Contact, and the GitHub link if the repository stays public.
8. Add only a few links from the app back to the marketing site: a help link in the profile menu, and a "How settle-up works" link on the balances screen.

## Sitemap plan and quality gates

`app/sitemap.ts` builds the list from the content source, so a page appears there only once it is published.

| Rule | Detail |
| --- | --- |
| Include | Marketing pages that are canonical, indexable and return 200 |
| Exclude | Every app route, auth pages, drafts, redirected URLs |
| `lastModified` | The content's own "updated" date, not the build time |
| Size | One file is enough until there are 1,000 or more URLs |
| Route guides | At most 10 at first. Add more only when at least 7 of the first 10 are indexed and getting impressions after 8 weeks. Hard limit of 30 until the next review |
| Route guide gate | Each one needs: a hand-written itinerary, a worked cost split for a named group size, at least 3 facts specific to the route (season, road condition notes, typical stays), and a manual review. Pages that only swap the city names are not allowed |

## User journeys

| Visitor | Lands on | Next | Converts by |
| --- | --- | --- | --- |
| Organiser after a messy trip | A guide such as split hotel cost for different nights | Settle-up calculator with their numbers | Saving the result as a trip, or opening the demo |
| Splitwise user who hit the daily cap | `/compare/splitwise-alternative` | Fair split feature, then the demo | Starting a trip |
| Group planning a Goa trip | A seasonal guide or route guide | Trip budget calculator | Planning the route in a new trip |
| Friend who got a join link | `/j/{code}` (noindexed) | Sign up | Joining the trip |
| Someone checking the brand | `/` or `/about` | Security, demo | Starting a trip |

## Next.js implementation map

Before writing code, read the matching guide in `node_modules/next/dist/docs` (the client's AGENTS.md asks for this). The conventions below exist in the installed version.

| Need | File or setting |
| --- | --- |
| Marketing route group with its own header and footer | `client/src/app/(marketing)/layout.tsx` and its pages, all server components |
| Home with server-rendered sections and client islands | Move the static parts of `app/page.tsx` into server components. Keep `YourTrips`, `PendingInvites`, `JoinCodeForm` and the demo button as client components |
| robots.txt | `client/src/app/robots.ts` (`MetadataRoute.Robots`) |
| sitemap.xml | `client/src/app/sitemap.ts` (`MetadataRoute.Sitemap`) |
| Share image | `client/src/app/opengraph-image.png` (1200x630), plus per-section images where useful |
| Web app manifest | `client/src/app/manifest.ts` |
| Canonicals and default metadata | `metadataBase` and `alternates` in the root layout, `metadata` exported from each page |
| JSON-LD | A small typed `JsonLd` server component that takes a schema object and escapes `<` as `<` |
| Noindex for app routes | `headers()` in `client/next.config.ts`, next to the existing security headers |
| Content | Typed content modules or MDX under `client/src/content/`, with frontmatter fields `title`, `description`, `published`, `updated`, `author` |
| Redirects | `redirects()` in `client/next.config.ts` |
| API noindex | One middleware line on the Express app that sets `X-Robots-Tag: noindex` |
