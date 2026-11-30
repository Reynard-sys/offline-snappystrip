# SnappyStrip SEO Fix Implementation Plan

**Prepared:** July 29, 2026  
**Site:** `https://www.snappystrip.app/`  
**Current audit score:** 53/100  
**Primary objective:** remove the technical and trust barriers that limit crawl consistency, page understanding, user confidence, and repeatable Core Web Vitals before investing in content growth or link building.

## 1. Evidence used

This plan consolidates and reconciles:

- `FULL-AUDIT-REPORT.md`
- `ACTION-PLAN.md`
- `PERFORMANCE-AUDIT-REPORT.md`
- `MOBILE_PERFORMANCE_QA.md`
- the homepage technical, content, schema, GEO, performance, image, and visual reports
- the team-page content, schema, GEO, performance, image, and visual reports
- the sitemap, SXO, and backlink reports
- the fresh July 29 live screenshots and repeated lab measurements
- the current Next.js application source

When reports conflict, the freshest repeatable live result takes precedence. Current source is the authority for implementation details.

### Reconciled findings

- There is no verified site-wide indexing block. The main indexing risk is inconsistent host canonicalization, not `noindex`.
- The old oversized-SVG issue has already been substantially addressed. Do not repeat the completed conversion work.
- Homepage LCP is currently about 2.75–2.98 seconds in repeated mobile lab runs, not the older single-run 3.42 seconds.
- Team-page CLS is unstable at 0.024–0.206. The current `team-mobile-photo.webp` declaration uses the wrong intrinsic aspect ratio and is an active regression.
- TBT lab data is not INP. INP remains unknown until field data or real-user monitoring exists.
- `llms.txt` and IndexNow are optional discovery enhancements, not critical SEO fixes.
- FAQ rich-result markup is not a priority for this commercial site. The FAQ should be server-rendered for users and crawlers, but no Google FAQ rich-result benefit should be assumed.
- No backlink penalty or toxic-link problem was established. Do not create a disavow file without verified evidence.

## 2. Definition of success

The remediation is complete when all of these conditions are met:

| Area | Current baseline | Initial target |
|---|---:|---:|
| Overall SEO health | 53/100 | 75+ after foundation; 80+ after structural/content work |
| Canonical host | Mixed apex and `www` | One preferred host; every alternate redirects once to a direct `200` |
| Homepage H1 | Missing | Exactly one descriptive H1 |
| Team-page H1 | Missing | Exactly one descriptive H1 |
| Responsive content trees | Three per public page | One semantic tree per indexable page |
| Homepage mobile lab LCP | 2.75–2.98 s | ≤2.5 s in three comparable runs |
| Homepage DOM elements | About 1,020 | Below 500 without removing useful content |
| Homepage image preloads | About 21 | Zero or one intentional LCP preload |
| Team-page mobile lab CLS | 0.024–0.206 | <0.10 in three comparable runs |
| Team-page image preloads | About 16 | Zero or one intentional LCP preload |
| Structured data | None | Valid, visible-content-backed graphs on homepage and team page |
| Trust/legal pages | Missing | Accurate Privacy and Terms pages linked globally |
| Search performance data | Not available | Search Console and analytics baselines established |

Traffic and ranking targets must be set only after Search Console has at least 28 days of reliable data.

## 3. Delivery order

Work must be delivered in four phases. Each phase has a release gate so regressions are caught before the next layer is added.

## Phase 0 — Baseline and product-truth inventory

**Goal:** freeze reliable evidence and prevent unsupported SEO copy.

### SEO-00: Create a reproducible baseline

**Priority:** P0  
**Estimate:** 0.5 day  
**Dependencies:** none

Record for `/` and `/team`:

- HTTP status, redirect chain, canonical, title, description, robots directive, and H1 count
- desktop and mobile screenshots at the audit viewports
- three mobile performance runs using the same environment
- request count, transfer size, DOM count, LCP element, image preloads, and layout shifts
- schema validation output

Store the dated results under `.seo-audit-output/`. Do not use one-off Lighthouse values as the sole release decision.

**Acceptance criteria**

- The baseline can be rerun with the same URLs, viewport, and throttling assumptions.
- Median values and run-to-run ranges are recorded.
- INP is listed as “field data unavailable,” not inferred from TBT.

### SEO-00A: Build a verified data-retention matrix

**Priority:** P0  
**Estimate:** 0.5–1 day  
**Dependencies:** product-owner confirmation before publishing

Inspect the active API routes, storage buckets, database schema, authentication flow, analytics, email flow, and deletion jobs. Begin with `src/lib/backend/constants.ts`, which currently defines:

- temporary media and email-job TTL: 12 hours
- persistent download-link TTL: 48 hours
- signed upload/download URL TTL: 10 minutes
- download session TTL: 15 minutes
- asset session TTL: 30 minutes

Document separately:

- uploaded photos and videos
- generated photo strips
- custom designs and saved collections
- account and authentication data
- email delivery metadata
- analytics/cookies
- logs and backups
- user deletion controls

**Acceptance criteria**

- Every public privacy claim maps to an implemented route, database rule, job, or confirmed third-party behavior.
- Claims such as “on-device,” “never stored,” “deleted immediately,” “free,” “no signup,” and “no watermark” are not published unless verified for every relevant workflow.

## Phase 1 — Crawl, relevance, and trust foundation

**Goal:** make the two public pages unambiguous to crawlers and useful to search visitors.

### SEO-01: Standardize the canonical host

**Priority:** P0  
**Estimate:** 0.5 day  
**Dependencies:** deployment/domain access

Use `https://www.snappystrip.app` as the preferred host because that is the current public URL supplied for the audit. If the business intentionally prefers the apex host, reverse this decision everywhere—never mix the two.

Implementation:

1. Add one shared site configuration module, for example `src/lib/site.ts`, containing the canonical origin, brand name, and default description.
2. Update `src/app/layout.tsx`, `src/app/robots.ts`, and `src/app/sitemap.ts` to consume that source.
3. Ensure page metadata resolves canonicals against the same `metadataBase`.
4. Configure the non-preferred domain to issue a single permanent redirect to the same path and query string on the preferred domain.
5. Add only direct-`200` preferred-host URLs to the sitemap.
6. Verify HTTP, apex HTTPS, and `www` HTTPS variants.

**Acceptance criteria**

- `http://snappystrip.app/x`, `https://snappystrip.app/x`, and any other supported variant end at `https://www.snappystrip.app/x`.
- There is no redirect loop or multi-hop chain.
- Sitemap URLs return direct `200` responses and match their canonical tags.
- Open Graph URLs, robots sitemap reference, structured data, and internal absolute URLs use the same host.

### SEO-02: Repair titles, descriptions, headings, and brand consistency

**Priority:** P0  
**Estimate:** 0.5–1 day  
**Dependencies:** SEO-01

Files include `src/app/page.tsx`, `src/app/team/page.tsx`, shared navigation/footer components, and public copy/data modules.

Recommended metadata:

- Homepage title: `Online Photo Strip Maker | SnappyStrip`
- Homepage description: `Create and customize digital photo strips in your browser with your own photos, designs, and event themes.`
- Team title: `Meet the SnappyStrip Team`
- Team description: `Meet the designer and developer behind SnappyStrip and learn why they built a customizable browser-based photo booth.`

Use one visible, descriptive H1 per page:

- Homepage: `Create custom photo strips online`
- Team: `Meet the team behind SnappyStrip`

The decorative image title can remain, but it must not be the only expression of the page topic. Standardize all public references to `SnappyStrip`; fix stray `SnapStrip` strings and corrupted arrow/dash characters.

**Acceptance criteria**

- Each indexable page has one H1 and a logical H2/H3 hierarchy.
- Titles and descriptions are unique and accurately match visible content.
- Open Graph and Twitter metadata exist for both pages.
- No title image has generic alt text such as “Team Title.”
- Decorative images use empty alt text; informative images use specific, concise alt text.

### SEO-03: Make the homepage utility-first

**Priority:** P0  
**Estimate:** 1–2 days  
**Dependencies:** SEO-00A, SEO-02

The sampled search results favor tools that let visitors start immediately. Refactor the first viewport so it answers:

1. What is this?
2. What can I make?
3. How do I start?
4. What happens to my photos?

Implementation:

- Put the H1 and a one-sentence answer block in the initial HTML.
- Use a direct primary CTA such as `Open Photo Booth` or `Create a Photo Strip`.
- Keep the primary CTA within the 1080px desktop fold and the first mobile viewport.
- Show an authentic sample output close to the CTA.
- Add a short trust/expectation line containing only verified attributes.
- Ensure the intro animation never prevents a visitor or crawler from understanding or starting the tool.

Do not copy competitor promises. “Free,” “no signup,” “no watermark,” and privacy statements must pass SEO-00A first.

**Acceptance criteria**

- The page topic, output, and primary action are understandable without scrolling or playing animation.
- The CTA reaches the real workflow with no misleading intermediate step.
- The initial server HTML contains the H1 and explanatory copy.

### SEO-04: Publish accurate Privacy and Terms pages

**Priority:** P0  
**Estimate:** 1–2 days plus legal/product review  
**Dependencies:** SEO-00A

Add:

- `src/app/privacy/page.tsx`
- `src/app/terms/page.tsx`

Privacy must cover collection, purpose, storage location, retention, deletion, processors, cookies/analytics, security limits, children/age considerations if applicable, international processing if applicable, and contact details. Terms must cover permitted use, user-upload rights, prohibited content, intellectual property, service availability, warranty/liability limitations, termination, and changes.

Both pages should be substantive server-rendered pages with unique metadata, canonical URLs, update dates, and global footer links. Product/legal review is required; this plan is not legal advice.

**Acceptance criteria**

- The copy exactly reflects implemented behavior and named processors.
- Footer links are visible and keyboard accessible on every public page.
- Pages return direct `200`, have self-canonicals, and are included in the sitemap after publication.

### SEO-05: Add safe structured data

**Priority:** P1  
**Estimate:** 1 day  
**Dependencies:** SEO-01, SEO-02, SEO-04

Follow the installed Next.js 16 documentation: render a native server-side `<script type="application/ld+json">` and escape `<` in serialized JSON.

Create a small server-only helper and typed schema builders, for example:

- `src/components/seo/json-ld.tsx`
- `src/lib/seo/schema.ts`

Homepage graph:

- `WebSite`
- `Organization`
- a conservative `WebApplication` or `SoftwareApplication` only when every property is visible and factual

Team-page graph:

- `AboutPage`
- `Organization`
- two `Person` entities
- `BreadcrumbList`

Use stable `@id` URLs so entities connect across pages. The footer logo asset may be used for the organization only if its public URL, dimensions, and branding are correct.

Do not add:

- fake reviews or aggregate ratings
- `FAQPage` for an assumed Google rich result
- `HowTo` unless a real step-by-step page exists
- `ProfilePage` for the two-person team page
- properties that are absent from visible content

**Acceptance criteria**

- Rich Results Test and Schema.org validator report no blocking errors.
- Structured facts match visible page content.
- JSON-LD is present in raw server HTML and does not require hydration.

### SEO-06: Render one crawlable FAQ

**Priority:** P1  
**Estimate:** 1 day  
**Dependencies:** SEO-02

Replace three JavaScript-dependent FAQ implementations with one shared semantic component. Prefer native `<details>` and `<summary>` or an accessible disclosure component whose questions and answers are present in server HTML.

Revise answers to address verified user concerns:

- supported inputs and outputs
- how customization works
- browser/device requirements
- storage and deletion behavior
- account requirements
- troubleshooting and support

**Acceptance criteria**

- All answers appear in “view source.”
- Keyboard and screen-reader behavior is correct.
- Each question is rendered once in the DOM.
- No FAQ rich-result promise is included in reporting.

## Phase 2 — Structural performance and mobile quality

**Goal:** remove duplicated page trees and unbounded speculative loading—the two largest shared technical causes.

### SEO-07: Replace triple responsive DOM trees

**Priority:** P0  
**Estimate:** 4–7 days  
**Dependencies:** screenshot baseline from SEO-00  
**Risk:** high visual-regression risk

Start with `/team`, then `/`. Do not refactor all 21 workflow routes in the same pull request.

Current problem:

- `src/app/page.tsx` renders complete mobile, tablet, and desktop trees.
- `src/app/team/page.tsx` follows the same pattern.
- CSS hides two trees visually, but crawlers, the browser, image selection, hydration, and accessibility tooling still encounter the duplicated content.

Implementation:

1. Define the shared semantic section order.
2. Extract one navigation, main content tree, FAQ, and footer.
3. Use CSS grid/flex, container/media queries, responsive sizing, and art direction only where necessary.
4. Keep static content in Server Components.
5. Push client boundaries down to interactive leaves such as menus, accordions, modal buttons, and the hero animation.
6. Use `<picture>` or a deliberately selected responsive asset when the actual artwork differs by viewport.
7. Preserve the design at 390px, 834px, 1280px, and 1440px widths.

After the public pages stabilize, open a separate application-performance epic to consolidate the workflow routes. Those routes are not the immediate organic landing-page priority.

**Acceptance criteria**

- Every public sentence, heading, link, and form control exists once in the DOM.
- Homepage DOM is below 500 elements or has a documented reason.
- Team-page DOM is materially reduced from 631.
- No duplicate IDs, duplicate landmarks, or hidden focusable controls remain.
- Visual regression screenshots pass at all four target widths.
- Core workflows and authentication callbacks still function.

### SEO-08: Correct image dimensions and responsive selection

**Priority:** P0  
**Estimate:** 1–2 days  
**Dependencies:** can begin before SEO-07

Immediate team-page fix:

- `public/ui/team-mobile-photo.webp` is 512×792.
- `src/components/team/mobile/page.tsx` currently declares it as 1420×396.
- Correct the intrinsic dimensions or use a static import so Next.js reads them automatically.
- Add an accurate `sizes` value so a roughly 255px rendered image does not request a 3840px candidate.

Then audit every above-the-fold `Image`:

- width/height must preserve the source aspect ratio
- responsive images need accurate `sizes`
- only the true LCP image may use `preload`
- prefer `fetchPriority="high"` or `loading="eager"` where Next.js 16 guidance makes preload unnecessary
- remove deprecated `priority` use during touched-file refactors
- below-fold images should use normal lazy loading
- decorative assets need empty alt text

Do not preload separate mobile, tablet, and desktop LCP candidates. Browser selection must happen before fetching unnecessary variants.

**Acceptance criteria**

- Team CLS stays below 0.10 in three comparable mobile runs.
- The mobile team photo requests an appropriately sized candidate.
- Homepage and team page each have no more than one intentional image preload.
- `next/image` emits no invalid aspect-ratio or deprecated-prop warnings in touched code.

### SEO-09: Remove global route/image warming from public entry pages

**Priority:** P0  
**Estimate:** 1–2 days  
**Dependencies:** SEO-00 baseline

`src/components/ui/route-asset-preloader.tsx` currently:

- decodes all images in the current document, including hidden responsive trees
- prefetches up to five next routes from the homepage
- fetches each route’s HTML
- parses every response
- warms every discovered image

Remove it from the root layout while measuring navigation behavior. If workflow transitions have a proven latency problem, replace it with a bounded strategy:

- prefetch only the most likely next route
- trigger on visible-link intent, hover, focus, or controlled idle time
- never parse remote route HTML to discover every image
- respect Save-Data and slow network conditions
- cancel obsolete work
- keep public landing-page LCP bandwidth uncontested

**Acceptance criteria**

- The homepage no longer downloads assets belonging only to five future routes during initial idle time.
- Request count and transfer size fall materially without a user-visible workflow regression.
- Any retained prefetch has a measured benefit and an explicit cap.

### SEO-10: Establish route performance budgets

**Priority:** P1  
**Estimate:** 1 day setup, then ongoing  
**Dependencies:** SEO-07 through SEO-09

Initial mobile lab budgets:

| Budget | Homepage | Team |
|---|---:|---:|
| LCP | ≤2.5 s | ≤2.5 s |
| CLS | <0.10 | <0.10 |
| TBT diagnostic | <200 ms | <200 ms |
| Image preloads | ≤1 | ≤1 |
| Requests | <90 | <75 |
| Transferred bytes | <1.7 MB | <1.4 MB |
| DOM elements | <500 | <400 |

These are release guardrails, not field-CWV substitutes. Add real-user Web Vitals collection or use CrUX/Search Console when traffic supports it.

Investigate after the structural fixes:

- 138–171 KB of unused homepage JavaScript
- image compression/sizing savings
- hero resource delay
- animation libraries in non-interactive sections
- route-level loading boundaries

**Acceptance criteria**

- Three-run median meets the LCP and CLS budgets.
- A CI or documented release check reports budget regressions.
- Field INP is monitored separately when data becomes available.

### SEO-11: Fix mobile accessibility and tap targets

**Priority:** P1  
**Estimate:** 1–2 days  
**Dependencies:** preferably SEO-07

Increase interactive hit areas to at least 44×44 CSS pixels, including:

- hamburger/menu controls
- logo/home control
- team back button
- social links
- drawer rows
- support/donate trigger

Raise team-page support/body copy that currently renders near 12.7–13.7px. Check contrast, focus visibility, modal focus trapping, reduced-motion behavior, and keyboard order.

**Acceptance criteria**

- No primary interactive target is smaller than 44×44 CSS pixels.
- Text remains readable at 320px width and 200% zoom.
- Keyboard navigation reaches controls in visible order with a clear focus state.
- Automated accessibility checks and manual menu/modal tests pass.

## Phase 3 — Content depth, proof, and security

**Goal:** improve E-E-A-T and citability without padding pages or inventing claims.

### SEO-12: Strengthen homepage explanatory content

**Priority:** P1  
**Estimate:** 1–2 days  
**Dependencies:** SEO-00A, SEO-03, SEO-07

Add concise, unique, server-rendered passages covering:

- what SnappyStrip creates
- the capture/upload-to-customize-to-download flow
- supported event/use cases
- what makes custom strips distinct
- verified privacy and retention behavior
- limitations and requirements where relevant

Favor answer-first sections that can stand alone in search and AI citations. Use clear headings and concrete nouns rather than marketing-only slogans. Reuse one content source across breakpoints.

**Acceptance criteria**

- The homepage no longer depends on repeated responsive copies to appear substantial.
- Each section answers a distinct user question.
- Claims are specific, verifiable, and visible.
- There is no keyword stuffing or arbitrary word-count padding.

### SEO-13: Turn the team page into a credible About page

**Priority:** P1  
**Estimate:** 1–2 days  
**Dependencies:** team approval, SEO-02, SEO-07

Add:

- concise professional bios for Joyrel Baladjay and Reynard Rabanal
- role, responsibilities, relevant skills, and linked profiles they approve
- a dated product origin or milestone timeline
- a clearer explanation of design and engineering decisions
- a relevant CTA back to the photo-strip maker

Replace vague/generic image alts such as “Modes Title.” Avoid unsupported awards, usage figures, or customer claims.

**Acceptance criteria**

- The page identifies who built the product, what each person does, and when/why it was built.
- Person schema matches the visible bios.
- The page has a useful next action besides donation.

### SEO-14: Add proof without manufacturing social proof

**Priority:** P2  
**Estimate:** ongoing  
**Dependencies:** actual evidence

Suitable proof includes:

- original sample strips with descriptive captions
- a transparent “how it works” explanation
- real release milestones
- verified user examples with permission
- published limitations and privacy behavior
- authentic testimonials with source and consent

Do not add ratings, review counts, user totals, or partner logos without evidence.

### SEO-15: Add security headers carefully

**Priority:** P1  
**Estimate:** 1–2 days  
**Dependencies:** origin and script inventory; stage testing

Inventory all required connections first: Supabase, storage/CDN origins, analytics, email-related redirects, fonts, media, inline scripts, and development-only origins.

Add an appropriate baseline through the deployment platform or Next.js headers:

- `Content-Security-Policy` using a tested nonce/hash strategy where needed
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy`
- `Permissions-Policy`
- frame protection through CSP `frame-ancestors`

HSTS is already present and should be retained. Do not deploy a restrictive CSP directly to production without Report-Only validation because the app contains inline and client-side behavior.

**Acceptance criteria**

- CSP is tested in Report-Only mode first.
- Auth, uploads, camera/media, customizer, downloads, and analytics still work.
- The final header set is documented and passes a security-header check.

## Phase 4 — Search growth and authority

**Goal:** earn additional discovery only after the product pages are technically sound.

### SEO-16: Build a lean public information architecture

**Priority:** P2  
**Estimate:** 2–4 weeks, incremental  
**Dependencies:** Phases 1–3

Do not launch a large generic SaaS blog. Start with pages that answer actual photo-strip tasks and can offer original examples:

```text
/
├── team/
├── privacy/
├── terms/
├── how-it-works/
├── templates/                  # only if real browsable templates exist
└── guides/
    ├── photo-strip-sizes/
    ├── event-photobooth-checklist/
    └── how-to-make-a-photo-strip/
```

Each new page must have:

- a distinct intent and title
- original screenshots, examples, or data
- a clear author/reviewer
- a relevant product CTA
- links to the homepage and related guides
- a direct `200`, self-canonical, and sitemap entry

Do keyword and SERP validation before finalizing slugs. The audit’s sample queries indicate a tool-first intent, but they are not a full keyword dataset.

**Acceptance criteria**

- No thin tag, archive, filtered, or near-duplicate pages are indexed.
- Every new page has a unique purpose and meaningful internal links.
- Search Console confirms discovery and indexation.

### SEO-17: Earn relevant links and brand mentions

**Priority:** P2  
**Estimate:** ongoing  
**Dependencies:** link-worthy pages and examples

Because the backlink dataset was insufficient, begin with measurement rather than cleanup:

1. Verify Search Console and Bing Webmaster Tools.
2. Record referring domains, linked pages, anchors, and lost links.
3. Publish assets worth citing: printable size reference, event checklist, original template gallery, or browser photobooth implementation notes.
4. Reach out selectively to event planners, school organizations, wedding-resource sites, photography communities, and web-tool directories.
5. Seek editorially relevant links and real examples, not bulk directory submissions or paid link packages.

**Acceptance criteria**

- A baseline exists before outreach.
- New links come from contextually relevant, independently maintained pages.
- No disavow action occurs without verified manipulative links and a documented reason.

### SEO-18: Add measurement and monitoring

**Priority:** P1  
**Estimate:** 1 day setup, ongoing review  
**Dependencies:** production access

Configure:

- Google Search Console domain property
- sitemap submission
- Bing Webmaster Tools
- privacy-appropriate analytics
- Core Web Vitals/RUM reporting
- uptime and redirect checks
- monthly crawl and schema validation

Track:

- indexed pages and exclusions
- clicks, impressions, CTR, and average position by query/page
- branded vs non-branded queries
- CTA starts and completed downloads
- field LCP, INP, and CLS by route/device
- referring domains and linked landing pages

**Acceptance criteria**

- The team has a dated baseline and named owner.
- Alerts cover host/canonical changes, sitemap failures, `noindex`, 4xx/5xx, schema errors, and CWV regressions.
- KPI decisions use at least 28 days of comparable data where seasonality permits.

### SEO-19: Optional discovery enhancements

**Priority:** P3  
**Estimate:** 0.5 day each  
**Dependencies:** stable canonical/indexing foundation

Consider:

- a concise `llms.txt` that points to canonical, genuinely useful pages
- IndexNow if the site begins publishing or updating content frequently

These do not replace crawlable HTML, sitemaps, internal links, structured data, or Search Console.

## 4. Recommended sprint sequence

### Sprint 1 — Critical correctness

- SEO-00 baseline
- SEO-00A data-retention matrix
- SEO-01 canonical host
- SEO-02 metadata, H1s, and brand cleanup
- SEO-08 team intrinsic-size regression
- SEO-09 disable global public-page asset warming

**Release gate:** direct-`200` sitemap URLs, one canonical host, one H1 per public page, team CLS <0.10, no workflow regression.

### Sprint 2 — Search experience and trust

- SEO-03 utility-first hero
- SEO-04 Privacy and Terms
- SEO-05 structured data
- SEO-06 server-rendered FAQ
- SEO-11 urgent tap-target fixes

**Release gate:** validated schema, truthful trust copy, CTA visible in first viewport, accessibility smoke tests pass.

### Sprint 3 — Structural performance

- SEO-07 consolidate `/team`
- SEO-07 consolidate `/`
- SEO-08 complete public-page image audit
- SEO-10 enforce budgets

**Release gate:** single semantic tree per public page, performance budgets met in three comparable runs, screenshots approved at four widths.

### Sprint 4 — Depth and hardening

- SEO-12 homepage content
- SEO-13 team credibility
- SEO-14 evidence-backed proof
- SEO-15 staged security headers
- SEO-18 measurement

**Release gate:** content and schema agree, auth/media workflows pass CSP testing, Search Console and RUM receive data.

### Month 2 onward — Growth

- SEO-16 validate and publish one useful resource at a time
- SEO-17 targeted authority building
- SEO-19 optional discovery files
- monthly crawl, CWV, schema, and performance review

## 5. Dependency and risk register

| Risk | Impact | Control |
|---|---|---|
| Preferred host changed in code but not at the platform | Duplicate signals and redirect chains | Coordinate domain, redirect, metadata, sitemap, and schema in one release |
| Privacy copy is written from assumptions | Legal and trust risk | Complete SEO-00A and obtain product/legal review |
| Responsive consolidation changes the design | Conversion or usability regression | Refactor one page at a time and compare four viewport screenshots |
| Too many image hints remain | LCP bandwidth competition | Allow no more than one intentional LCP preload per page |
| CSP blocks auth, storage, or camera flows | Broken application | Inventory origins and stage in Report-Only mode |
| Schema contains invisible or invented facts | Manual action/lost trust | Generate only from reviewed visible content |
| New guides become thin SEO pages | Index bloat | Require original examples, distinct intent, and editorial review |
| Old performance reports are treated as current | Duplicate or irrelevant work | Fresh live repeat data and current source always win |

## 6. Verification checklist for every SEO release

Run:

```powershell
npm run lint
npm run build
```

Then verify production, not just localhost:

- preferred and alternate host redirect behavior
- canonical, title, description, robots, H1, and raw server HTML
- `robots.txt` and `sitemap.xml`
- schema validation
- three comparable mobile performance runs
- 390px, 834px, 1280px, and 1440px screenshots
- keyboard navigation, menu, FAQ, modal, and 200% zoom
- auth callback, camera/upload, customization, save, download, and email flows
- no new console, hydration, CSP, or image warnings

## 7. Explicit non-goals

The following are intentionally excluded from the immediate fix work:

- redoing the already completed large-SVG conversion project
- mass-producing blog or programmatic pages
- adding fake reviews, ratings, awards, partners, or usage statistics
- adding FAQ schema solely for Google rich results
- treating TBT as measured INP
- treating `llms.txt` as a critical indexing requirement
- submitting a disavow file without evidence
- making unverified privacy, price, watermark, account, or on-device-processing claims
- refactoring all workflow routes in the same change as the two public SEO pages

## 8. Final completion criteria

The SEO remediation project is considered complete when:

1. one preferred host is enforced everywhere;
2. all sitemap URLs are canonical direct `200` pages;
3. the homepage and team page each render one semantic server-readable content tree and one H1;
4. image loading and speculative prefetching meet the route budgets;
5. homepage LCP and team CLS pass the repeated lab gates;
6. privacy and terms accurately reflect real data behavior;
7. structured data validates and matches visible content;
8. the homepage exposes a direct, comprehensible product action;
9. Search Console, analytics, RUM, and monthly regression checks are active; and
10. growth content and outreach begin only after the foundation release remains stable.
