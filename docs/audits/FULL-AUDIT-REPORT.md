# SnappyStrip Full SEO Audit

Analyzed: 2026-07-29  
Primary URL: https://www.snappystrip.app/  
Business type: SaaS / consumer web application  
Industry: online photobooth and digital photo-strip creation

## Executive summary

**SEO Health Score: 53/100 — needs improvement**

The site is reachable, server-rendered, mobile-responsive, HTTPS-only, and not blocked from search or AI crawlers. There is no verified critical indexing blocker or penalty. The main problem is that strong technical signals disagree with each other and the two indexable pages do not clearly describe or prove the product to search engines or first-time visitors.

The highest-priority issue is the hostname conflict: the live `www` pages return `200`, while canonicals, Open Graph URLs, `robots.txt`, and the sitemap point to the apex host, which permanently redirects back to `www`. Google treats redirects and `rel=canonical` as strong canonical signals and sitemap inclusion as a weaker one, so these signals should reinforce the same URL rather than conflict. See [Google's canonicalization guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).

The homepage also has no text H1, a brand-only 11-character title, no schema, thin unique copy, and a desktop hero whose primary “Get Started” action is below the fold. Fresh mobile lab tests showed an otherwise good Lighthouse score but an LCP of 2.75–2.98 seconds, above the 2.5-second “good” threshold. Field Core Web Vitals and actual Google indexation could not be confirmed without CrUX and Search Console.

### Scorecard

| Category | Weight | Score | Main reason |
|---|---:|---:|---|
| Technical SEO | 22% | 72 | Crawlable and SSR, but canonical/sitemap host conflict |
| Content quality | 23% | 50 | Clear voice and real team, but thin product/trust coverage |
| On-page SEO | 20% | 42 | No H1, weak title targeting, duplicated responsive markup |
| Schema / structured data | 10% | 0 | No JSON-LD, Microdata, or usable RDFa |
| Performance | 10% | 82 | Strong lab scores, but homepage LCP fails and team CLS is unstable |
| AI search readiness | 10% | 51 | AI crawlers allowed and content SSR, but weak citability/entity signals |
| Images | 5% | 88 | Good format/alt coverage, offset by excessive responsive assets/preloads |

Weighted result: 53.4, rounded to **53/100**.

### Top five high-priority issues

1. Canonicals, sitemap URLs, `robots.txt`, and social URLs point to a hostname that redirects.
2. Both indexable pages have no H1; the homepage title is only `SnappyStrip`.
3. Three full responsive component trees duplicate content, headings, images, navigation, and preload work.
4. Product, privacy, retention, ownership, proof, and legal information are too thin for a photo-handling web app.
5. Structured-data coverage is 0%; the homepage is also missing the best-supported `WebSite` site-name signal.

### Top five quick wins

1. Change the shared site URL to `https://www.snappystrip.app` in metadata, robots, sitemap, canonicals, Open Graph, and schema.
2. Add one visible text H1 per page and a descriptive homepage title.
3. Fix the team-image intrinsic dimensions and add accurate responsive `sizes`.
4. Add `WebSite` + `Organization` JSON-LD on `/` and `AboutPage` + `BreadcrumbList` + `Person` entities on `/team`.
5. Put a concise benefit statement and “Get Started” above the desktop fold.

## Crawl and indexability

The public crawl found eight internally linked HTML routes. Only `/` and `/team` are indexable. The six app-flow routes discovered through navigation return `200` with `noindex, nofollow`, which is appropriate for private or task-oriented application states.

| URL | Status | Robots | Sitemap | Canonical result |
|---|---:|---|---|---|
| `/` | 200 | index, follow | Included | Points to redirecting apex host |
| `/team` | 200 | index, follow | Included | Points to redirecting apex host |
| `/collection` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |
| `/options` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |
| `/use` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |
| `/custom` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |
| `/upload-modes` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |
| `/modes` | 200 | noindex, nofollow | Excluded | Appropriate exclusion |

The codebase contains additional task/auth/download routes, but they are `noindex`, blocked where appropriate, unlinked, or tokenized. A fabricated URL correctly returned `404` with no soft-404 behavior.

The XML sitemap is syntactically valid and includes the correct two logical pages. Its exact direct-`200` coverage is 0/2 because both `<loc>` entries use `https://snappystrip.app`, which returns `308`. Google recommends listing fully qualified canonical URLs that it can crawl exactly as supplied. See [Google's sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## Technical SEO

### What passes

- HTTPS and TLS 1.3 work; HSTS is present with `max-age=63072000`.
- `robots.txt` and `sitemap.xml` return `200`.
- Critical copy, links, and metadata exist in initial HTML; indexing does not depend on JavaScript.
- Mobile viewport configuration is present.
- No mixed-content resources, redirect loops, or soft 404s were found.
- All tested AI crawlers inherit `User-agent: *; Allow: /`.

### Findings

**High — canonical-host conflict.** `https://www.snappystrip.app/` and `/team` return `200`, but each declares a non-`www` canonical that redirects back to `www`. The sitemap and Open Graph URLs repeat the same conflict.

**Medium — two-hop redirect.** `http://snappystrip.app/` redirects to `https://snappystrip.app/`, then to `https://www.snappystrip.app/`. Send all noncanonical variants directly to the final host.

**Medium — missing defensive headers.** CSP, `frame-ancestors`/`X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy` were absent. These are primarily security hardening rather than direct ranking factors, but they matter for trust and safe deployment.

**Low — no discoverable IndexNow implementation.** This is optional and should follow the canonical and content fixes.

Primary implementation files:

- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/team/page.tsx`
- `src/app/robots.ts`
- `src/app/sitemap.ts`

## Content quality and E-E-A-T

Content quality scored **50/100**; E-E-A-T scored **38/100**.

### Positive signals

- The team page names Joyrel Baladjay and Reynard Rabanal with Designer/Developer roles.
- It links to LinkedIn, GitHub, a portfolio, and social profiles.
- The origin story, gallery, and custom artwork are clearly first-party.
- Readability is easy: the homepage prose measured around grade 3.7 and the team page around grade 6.1.
- Keyword use is natural rather than stuffed.

### Gaps

**High — thin unique coverage.** After removing three responsive copies, the homepage contains about 258 unique words and `/team` about 203. The homepage does not sufficiently explain how the product works, supported devices/browsers, output formats, customization limits, event use cases, retention, deletion, or what makes it different.

**High — missing trust/legal layer.** `/privacy`, `/privacy-policy`, `/terms`, and `/terms-of-service` return `404`. This is material for a product that handles photos, designs, accounts, saved collections, email, and downloads.

**High — ambiguous retention language.** The FAQ says collections can be saved across devices while photos and designs are “never stored permanently.” Explain what is uploaded, what is stored, where, for how long, how users delete it, and which processors are involved.

**Medium — limited authority proof.** There are no testimonials, event case studies, usage figures, press mentions, awards, partnerships, or externally verifiable outcomes.

**Medium — editorial polish.** Phrases including “Why we build SnappyStrip?” and “Choose among pre-made strips for you!” should be edited for professional clarity.

## On-page SEO and search experience

The two indexable pages have unique metadata, but important search-intent signals are weak.

| Element | Homepage | Team |
|---|---|---|
| Title | `SnappyStrip` (11 chars) | `Our Team \| SnappyStrip` (22 chars) |
| Meta description | 106 chars | 114 chars |
| H1 | Missing | Missing |
| Raw H2 count | 48 | 30 |
| Canonical | Redirecting apex URL | Redirecting apex URL |
| JSON-LD | None | None |

The excessive heading counts come from rendering complete mobile, tablet, and desktop trees simultaneously. Crawlers receive three copies even though CSS hides two from users.

The homepage’s likely target intent is “online photobooth” / “photo strip maker.” A sampled non-brand result set was utility-first: results overwhelmingly provided an immediately usable tool or prominent Open/Start action. SnappyStrip currently behaves as a hybrid marketing/tool page, but desktop visitors see the brand and mascot before the value proposition or primary action. This produced an SXO gap score of **36/100**.

Recommended metadata:

- Homepage title: `Free Online Photobooth & Photo Strip Maker | SnappyStrip`
- Homepage H1: `Free online photobooth and photo strip maker`
- Team title: `Meet the SnappyStrip Team | Online Photobooth Makers`
- Team H1: `Meet the team behind SnappyStrip`

Write descriptions for people, not character counts, but aim for a complete 120–160 character summary with the primary benefit and action.

## Schema and structured data

Implemented coverage is **0/100**:

- JSON-LD items: 0
- Microdata items: 0
- Usable Schema.org RDFa items: 0
- Currently eligible Google structured-data features: 0

Missing markup is not itself a Google penalty, and valid markup does not guarantee a rich result. Use it to make entities and relationships explicit. Google recommends `WebSite` markup on the homepage to state the preferred site name. See [Google's site-name documentation](https://developers.google.com/search/docs/appearance/site-names) and [general structured-data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

Recommended graph:

- `/`: `Organization` + `WebSite`
- `/team`: `AboutPage` + `BreadcrumbList` + the same `Organization` + two `Person` entities
- Optional semantic type: `WebApplication`; do not fabricate reviews, ratings, or pricing

Do not add `FAQPage` primarily for Google rich-result benefit: Google limits FAQ rich results to well-known government and health sites. The visible FAQ can still be improved for users and AI extraction. See [Google's FAQ/HowTo change](https://developers.google.com/search/blog/2023/08/howto-faq-changes).

Before adding entity markup, standardize `SnappyStrip` versus `SnapStrip` in copyright, email subject text, alt text, and visible copy.

## Performance and Core Web Vitals

Fresh Lighthouse 12.8.2 tests used two simulated-mobile runs and one desktop run per indexable URL.

| Page | Mobile score | LCP | CLS | TBT diagnostic |
|---|---:|---:|---:|---:|
| `/` | 92–94 | 2.75–2.98s | 0.032 | 90–131ms |
| `/team` | 88–99 | 2.00–2.39s | 0.024–0.206 | 42–44ms |

Desktop performance scored 98 on both pages, with LCP below one second.

**Important limitation:** these are lab measurements. No CrUX/RUM field LCP, INP, or CLS was available, and TBT was not treated as INP. A good LCP is 2.5 seconds or less at the 75th percentile, according to [web.dev's LCP guidance](https://web.dev/articles/lcp).

### Root causes

- Homepage: 2.40 MB, 124 requests, 1,020 DOM elements, and 66 rendered images.
- Team: 1.97 MB, 97 requests, 631 DOM elements, and 60–61 rendered images.
- Both pages render three complete responsive trees.
- `RouteAssetPreloader` warms current and next-route images aggressively.
- Homepage emits 21 image preloads; team emits 16.
- The homepage LCP hero lacks a deliberate active-viewport `fetchpriority=high`.
- Team mobile CLS is unstable because `team-mobile-photo.webp` is 512×792 but components declare 1420×396; other team title dimensions are also inconsistent.
- Responsive `sizes` are missing or inaccurate, causing 3840w assets to serve into small mobile slots.

Primary implementation files:

- `src/app/page.tsx`
- `src/app/team/page.tsx`
- `src/components/ui/route-asset-preloader.tsx`
- `src/components/team/mobile/page.tsx`
- `src/components/team/desktop/page.tsx`

## Images

The image score uses cached image analysis from 2026-07-26, validated against live DOM counts on 2026-07-29.

### What passes

- Live indexable pages had no `<img>` elements missing the `alt` attribute.
- Next/Image, WebP, and explicit dimensions are used broadly.
- No broken images or horizontal overflow appeared in fresh visual tests.
- Empty alt text was generally used for decorative art.

### Findings

- Homepage renders 106 raw image elements and team 83 because all responsive trees exist in the HTML.
- The codebase audit found 38 public assets over 200 KiB.
- Only a small fraction of Next/Image calls had accurate `sizes`.
- Hidden/below-fold artwork receives unnecessary priority or preload treatment.
- Some alt text is filename-like or inconsistent (`snappy-logo`, `SnapStrip Hero Title`) and should be made descriptive or explicitly decorative.

## AI search readiness

GEO readiness scored **51/100**.

### What passes

- GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, CCBot, anthropic-ai, Bytespider, and cohere-ai are allowed on `/` and `/team`.
- Core product and team content is available in initial server HTML.
- The team page provides named people, roles, social profiles, and a first-party origin story.

### Findings

- `llms.txt` returns a true 404. This is **low priority**: it is an optional emerging discovery aid, not an indexing or citation requirement.
- FAQ questions are server-rendered, but answers are interaction-gated/client-only.
- No H1, JSON-LD, citations, statistics, dates, or compact answer passages exist.
- Raw HTML repeats each unique paragraph three times.
- Exact brand searches surfaced little attributable third-party entity evidence and many similarly named products.
- `SnappyStrip` / `SnapStrip` inconsistency increases entity ambiguity.

First improve semantic HTML, entity schema, trust content, and off-site authority. Add a concise `llms.txt` afterward.

## Visual and mobile search experience

Fresh Playwright screenshots scored the homepage **67/100**, `/team` **64/100**, and the site **66/100** overall.

- Homepage “Get Started” begins below the 1920×1080 fold at approximately y=1143; it is visible on mobile.
- The desktop hero is memorable but does not state the user outcome or differentiator in text.
- Mobile hamburger, logo, drawer rows, team social controls, and Back control have hit areas below 48×48 CSS pixels.
- Team mobile supporting text is approximately 12.7–13.7px.
- Both pages passed horizontal-overflow, broken-image, mobile-menu operation, and major-overlap checks.

Artifacts:

- [Visual audit report](.seo-audit-output/visual-2026-07-29/VISUAL-AUDIT-REPORT.md)
- [Homepage screenshots](.seo-audit-output/visual-2026-07-29/screenshots/homepage)
- [Team screenshots](.seo-audit-output/visual-2026-07-29/screenshots/team)

## Off-page authority and backlinks

Backlink data was insufficient for a responsible numeric score.

The domain was absent from the cached Common Crawl 2026 Q1 graph, and exact-domain searches produced no candidate backlink URLs to verify. This means “not observed in this non-exhaustive dataset,” not “zero backlinks.” Moz and Bing Webmaster credentials were unavailable, so referring domains, anchors, spam risk, follow ratio, geography, and link velocity could not be measured.

Do not disavow anything without identified toxic domains or penalty evidence. Build legitimate editorial links through photographers, event planners, venues, DJs, wedding resources, creator-tool roundups, partner case studies, and linkable resources such as a print-size guide or photo-retention explainer.

## Index visibility

Public exact-domain and exact-brand search spot checks returned no result during this audit. That is directional evidence of weak discoverability, not proof that Google has not indexed the site. Confirm in Search Console:

1. URL Inspection for `/` and `/team`
2. Page indexing report
3. Submitted sitemap status
4. Search performance by query and page
5. Manual actions and security issues

## Audit limitations

- Google Search Console, GA4, PageSpeed Insights API, and CrUX credentials were unavailable.
- The PSI endpoint returned `429`; fresh local Lighthouse measurements were used.
- DataForSEO was unavailable, so no paid SERP, keyword-volume, AI-visibility, or complete backlink data was included.
- Backlink analysis used Common Crawl/basic verification only.
- Screenshots and Lighthouse are synthetic, not field-user data.
- Authenticated, tokenized download, editor-completion, and real-device states were outside the indexable SEO scope.
- No application code was changed.

See [ACTION-PLAN.md](ACTION-PLAN.md) for the prioritized implementation sequence and acceptance criteria.
