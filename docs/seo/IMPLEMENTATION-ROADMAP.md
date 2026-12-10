# TripSplit SEO implementation roadmap

Prepared 10 December 2026. Week 1 starts Monday 14 December 2026. Effort assumes one developer with 6 to 8 hours a week; Phase 1 front-loads code work.

Every code change keeps the project rules: TypeScript with no `any`, no code comments, no em dashes, controllers and service classes on the backend, responsive desktop and phone layouts, pointer cursors, and the repository checks passing (`npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, plus the no-comments and no-dashes scan). Before using a Next.js file convention, read its guide in `node_modules/next/dist/docs`.

Content for each week is in [CONTENT-CALENDAR.md](CONTENT-CALENDAR.md). The structure being built is in [SITE-STRUCTURE.md](SITE-STRUCTURE.md).

## Phase 1: Foundation (weeks 1 to 4, 14 December 2026 to 10 January 2027)

Goal: the site can be crawled, understood and trusted, and measurement is running.

### Week 1 (14 to 20 December): decisions, measurement, crawl basics

- [ ] Decide the domain (option A or B in [SEO-STRATEGY.md](SEO-STRATEGY.md) section 4). About 1 hour.
- [ ] If moving domain: add it in Vercel; update `APP_URL` and `CORS_ORIGINS` on the API, the client's public API and app URLs, `COOKIE_DOMAIN` if set, and the Google OAuth authorised origins; 301 every path from the old host. About 3 hours.
- [ ] Search Console property, Bing Webmaster Tools import. About 1 hour.
- [x] GA4 events through the existing GTM container: `demo_start` and `trip_create` added, `sign_up` and `login` already sent; `calculator_use` comes with the first calculator.
- [x] `client/src/app/robots.ts`: allow all, sitemap URL.
- [x] `client/src/app/sitemap.ts`: home only for now, built from `PUBLISHED_PAGES` in `client/src/lib/site.ts`.
- [x] Root layout metadata: `metadataBase`, title template, a descriptive default title, `openGraph`, `twitter`, optional verification tags, `lang="en-IN"`. Canonicals are set per page (home, login, signup) through `pageMetadata`, never in the layout.
- [x] `X-Robots-Tag: noindex, nofollow` in `client/next.config.ts` headers for `/t/:path*`, `/j/:path*`, `/profile`, `/notifications`, `/new`, `/forgot`.
- [x] API: `X-Robots-Tag: noindex, nofollow` on every response.

Set `NEXT_PUBLIC_SITE_URL` in Vercel to the public address (it is in `client/.env.prod`). Without it, the Vercel production domain is used.

Done when: `/robots.txt` and `/sitemap.xml` return 200; `curl -I` on `/t/anything` and `/j/anything` shows the noindex header; the home page `<head>` shows canonical, Open Graph and Twitter tags; Search Console has accepted the sitemap.

### Week 2 (21 to 27 December): marketing shell and home

- [ ] `client/src/app/(marketing)/layout.tsx` with a server-rendered header (Features, Compare, Tools, Guides, "Try the demo") and footer (hubs, About, Security, Privacy, Terms, Contact). Phone and desktop layouts. About 4 hours.
- [ ] Split the home page: server components for the hero text, features, how it works and FAQ; client islands for `YourTrips`, `PendingInvites`, `JoinCodeForm` and the demo button. About 3 hours.
- [ ] Put the rewritten home copy live (written in week 1, see the calendar). About 2 hours.
- [ ] A typed `JsonLd` server component that escapes `<` as `<`; home schema: Organization, WebSite, SoftwareApplication with `offers` at price 0 INR. About 2 hours.
- [ ] `client/src/app/opengraph-image.png` at 1200x630 and `client/src/app/manifest.ts`. About 1 hour.
- [ ] A generic share image and title for `/j/*`, with no trip details. 30 minutes.

Done when: the Rich Results Test shows the home schema with no errors; the home page HTML contains all its text without JavaScript; a WhatsApp or link-preview check shows the new share image.

### Week 3 (28 December to 3 January): demo page, about, contact, baseline speed

- [ ] `/demo`, `/about`, `/contact`. About 4 hours.
- [ ] Lighthouse lab runs on mobile for `/`, `/demo` and `/about`; record LCP, INP (Total Blocking Time as a stand-in in the lab), CLS and TTFB as the baseline. Fix anything outside the targets in [SEO-STRATEGY.md](SEO-STRATEGY.md) section 5. About 2 hours.
- [ ] Check whether the API host sleeps when idle; if it does, time the first demo start and decide on a warm-up ping or a plan change. 30 minutes.

Done when: the three pages are in the sitemap and every one meets the Core Web Vitals lab targets.

### Week 4 (4 to 10 January): trust pages and first review

- [ ] `/privacy` and `/terms` in plain language: accounts, trip data, email codes, Google sign-in, consent-based invites, the 90-day cleanups. About 4 hours.
- [ ] Add the homepage, privacy and terms links to the Google OAuth consent screen. 15 minutes.
- [ ] Client unit tests: the sitemap lists only marketing pages, and the robots output points to the sitemap. About 1 hour.
- [ ] Request indexing for the new pages in Search Console; read the Pages report. 30 minutes.

Done when: the Phase 1 success criteria in [SEO-STRATEGY.md](SEO-STRATEGY.md) section 9 are met.

## Phase 2: Expansion (weeks 5 to 12, 11 January to 7 March 2027)

Goal: the pages that convert, plus the first tool and the first guides.

| Week | Build | Content (see the calendar) | Off-site |
| --- | --- | --- | --- |
| 5 (11 Jan) | Content system: typed content modules or MDX under `client/src/content/` with title, description, published, updated, author; a breadcrumb component with BreadcrumbList; hub page template | Features hub, fair split by dates | |
| 6 (18 Jan) | Guide template with author box, dates, related links, BlogPosting schema | Settle up with UPI, the late joiners pillar guide | |
| 7 (25 Jan) | Help centre template, TechArticle schema, next and previous links | Splitwise alternative, help centre port | AlternativeTo listing |
| 8 (1 Feb) | Settle-up calculator on the shared engine, running in the browser, with "Save as a trip" | Calculator page, the fewest payments guide | SaaSHub and Indie Hackers listings |
| 9 (8 Feb) | Recalibrate the KPI targets with real Search Console data | Two feature pages | Product Hunt launch around the calculator |
| 10 (15 Feb) | Compare page template with a dated facts table and source links | vs Splitwise, vs Tricount | |
| 11 (22 Feb) | Security page | Hotel nights guide, plan together live | |
| 12 (1 Mar) | Internal link audit: every page has its planned in and out links | Manali guide, UPI collection guide | First community answers |

Local SEO does not apply, since TripSplit has no physical location. Search Console no longer has a country targeting setting, so the India signals come from the content itself: rupees, Indian place names, UPI, and the `en-IN` language tag.

Done when: the Phase 2 success criteria in [SEO-STRATEGY.md](SEO-STRATEGY.md) section 9 are met and 5 listings are live.

## Phase 3: Scale (weeks 13 to 24, 8 March to 30 May 2027)

Goal: the remaining tools, use cases and the original study, plus the first real link building.

| Weeks | Build | Content | Off-site and GEO |
| --- | --- | --- | --- |
| 13 to 14 (8 to 21 Mar) | Trip budget calculator | Calculator page, Ladakh guide | |
| 15 to 16 (22 Mar to 4 Apr) | Fuel cost splitter | Fuel guide, road trips use case | Show HN for the calculators |
| 17 to 18 (5 to 18 Apr) | | Compare refresh, Splitwise daily limit guide, college trips | Cross-post the fewest payments guide to dev.to and Hashnode with a canonical link back |
| 19 to 20 (19 Apr to 2 May) | A simulation script on the shared engine for the original study; publish the method | vs Wanderlog, the study | Pitch the study to communities and newsletters that cover personal finance and travel |
| 21 to 22 (3 to 16 May) | | Monsoon guide, Rajasthan guide | First monthly AI citation check across Google AI Overviews, ChatGPT and Perplexity for the 20 tracked queries |
| 23 to 24 (17 to 30 May) | An embeddable settle-up widget with a credit link (P3) | Best apps roundup, bachelor and offsite use cases | |

Performance work through this phase: keep every marketing template within the Core Web Vitals targets after each new component, and check the field data in Search Console once it appears.

Done when: the Phase 3 success criteria are met and there are 25 referring domains.

## Phase 4: Authority (months 7 to 12, June to December 2027)

Goal: depth on routes and seasons, outreach, and a review that sets up the next year.

| Month | Build | Content | Off-site |
| --- | --- | --- | --- |
| June | Route guide template: Article schema, a route map from the planner, a worked cost split | Route batch 1, trips abroad guide | Outreach to college travel and trekking clubs |
| July | | Compare refresh, Goa December guide, route batch 2 | Outreach to Indian travel bloggers who publish trip budgets (offer the calculators or a worked breakdown) |
| August | More schema: ItemList on hubs; Dataset on the study page if its data is published | Route review gate, Kerala guide, Diwali guide | Pitch the build story to Indian tech media |
| September | An author page with Person schema, linked from every byline | New Year guide, engineering explainer | Cross-post the explainer |
| October | Refresh the top 10 pages by impressions | Compare refresh, Rann Utsav guide | |
| November | Optional: test one Hindi page with `hreflang` if Search Console shows Hindi queries | Annual figures piece (only if the privacy policy allows) | |
| December | Year review: prune or merge pages with no impressions after 6 months; set the 2028 targets | | |

Done when: the Phase 4 success criteria are met and the 12-month KPI review is written.

## Every month

- [ ] Search Console: clicks, impressions, top 20 query count, Pages report errors, Core Web Vitals report
- [ ] GA4: demo starts, trips created and signups from organic, by landing page
- [ ] The 20-query check in Google AI Overviews, ChatGPT and Perplexity
- [ ] New referring domains, and any broken links
- [ ] One look at what Splitwise, Tricount and Wanderlog published that month

## Dependencies

| Task | Depends on |
| --- | --- |
| All outreach | The domain decision in week 1 |
| Compare pages | The trust pages being live, and facts checked on the publish date |
| Calculators | The shared engine's settlement and split functions running in the browser bundle without server-only imports |
| Original study | The calculators' simulation code |
| Route guides | The route guide template and a quality review of each page |
| Annual figures piece | The privacy policy covering anonymous aggregate statistics |

## Definition of done for any SEO page

- [ ] One query theme, answered in the first two or three sentences
- [ ] Unique title and description, a canonical, Open Graph tags
- [ ] Schema that validates in the Rich Results Test
- [ ] Breadcrumb, hub link and the planned internal links
- [ ] Phone and desktop layouts checked, with images sized to avoid layout shift
- [ ] Lighthouse mobile within the Core Web Vitals targets
- [ ] An automated accessibility check (axe) with no new issues
- [ ] Listed in the sitemap and inspected in Search Console
