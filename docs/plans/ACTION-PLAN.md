# SnappyStrip SEO Action Plan

This plan implements the findings in `FULL-AUDIT-REPORT.md`. There are no verified Critical issues under the audit definition (indexing blocks or penalties). Start with the High items below.

## High — complete within one week

### 1. Align the canonical hostname

**Impact:** Very high  
**Effort:** 2–4 hours  
**Owners:** platform + frontend

Use `https://www.snappystrip.app` consistently because it is the current direct-`200` production host.

Update:

- `src/app/layout.tsx`
- `src/app/robots.ts`
- `src/app/sitemap.ts`
- page canonicals and Open Graph URLs
- future JSON-LD `@id` and `url` fields
- platform redirects so every HTTP/apex variant goes directly to `https://www.snappystrip.app/...`

Acceptance criteria:

- `https://www.snappystrip.app/` and `/team` self-canonicalize.
- Every sitemap `<loc>` returns `200` without a redirect.
- `robots.txt` references the `www` sitemap.
- HTTP and apex variants use one permanent hop to the final URL.
- Re-submit the sitemap and request recrawl in Search Console.

### 2. Fix titles, H1s, and the above-fold proposition

**Impact:** Very high  
**Effort:** 0.5–1 day  
**Owners:** content + frontend

Homepage:

- Title: `Free Online Photobooth & Photo Strip Maker | SnappyStrip`
- H1: `Free online photobooth and photo strip maker`
- Add one sentence explaining the output, speed, privacy, and intended audience.
- Move “Get Started” above the desktop/laptop fold.

Team:

- Title: `Meet the SnappyStrip Team | Online Photobooth Makers`
- H1: `Meet the team behind SnappyStrip`

Keep the illustrated title artwork, but make it decorative beside real semantic text.

Acceptance criteria:

- Exactly one visible H1 per indexable page.
- Titles are unique, descriptive, and approximately 30–60 characters.
- Descriptions are complete 120–160 character summaries.
- Desktop visitors see the product benefit and primary CTA without scrolling.

### 3. Correct the performance regressions

**Impact:** High  
**Effort:** 1–2 days for immediate fixes; 2–4 days for consolidation  
**Owners:** frontend

Immediate:

- Correct the intrinsic dimensions/aspect ratios for `team-mobile-photo.webp` and `team-title.webp`.
- Add accurate breakpoint `sizes`.
- Give only the active homepage LCP image deliberate high priority.
- Remove priority/preload from hidden and below-fold art.

Structural:

- Replace the three mobile/tablet/desktop page trees with one semantic tree styled responsively.
- Restrict `RouteAssetPreloader` to intent or idle-time work; cap next-route image warming.

Acceptance criteria:

- Homepage mobile lab LCP ≤2.5s in at least three repeat runs.
- Team CLS <0.1 in at least three repeat runs.
- No 3840w image is served into a small mobile slot.
- One page tree, nav, footer, and content outline exist in the DOM.
- Field CWV is monitored once CrUX or RUM has enough data.

### 4. Publish a privacy and ownership trust layer

**Impact:** High  
**Effort:** 1–2 days  
**Owners:** product/legal + content

Publish:

- Privacy policy
- Terms of use
- Retention and deletion explanation
- Account/collection/photo/design storage details
- Processor and contact disclosures
- Clear ownership/operator information

Resolve the current tension between “saved across devices” and “never stored permanently.”

Acceptance criteria:

- Policies are linked in the footer.
- Claims match actual backend behavior.
- Retention periods, deletion controls, and third-party processors are explicit.
- The FAQ summarizes and links to the full policy.

### 5. Add accurate entity schema

**Impact:** High  
**Effort:** 0.5–1 day  
**Owners:** frontend + content

Add server-rendered JSON-LD:

- `/`: `Organization` + `WebSite`
- `/team`: `AboutPage` + `BreadcrumbList` + two `Person` nodes linked to the organization

Use verified profile URLs and the final `www` canonical. Do not fabricate reviews or ratings.

Acceptance criteria:

- JSON parses and validates.
- Schema describes visible page content.
- All URLs and `@id` values use the final canonical host.
- Google URL Inspection sees the markup.

## Medium — complete within one month

### 6. Expand product-intent content

Add concise, useful sections covering:

- What SnappyStrip is
- How it works
- Supported browsers/devices
- Strip sizes, image/video outputs, email, QR, and downloads
- Minimal, premade, custom, and upload workflows
- Event, wedding, party, creator, and scrapbook use cases
- Privacy and retention summary

Use a 130–170 word standalone “What is SnappyStrip?” answer block, question-led H2s, screenshots, and links into the tool. Do not pad the page to hit a word count.

### 7. Server-render useful FAQ answers

Render answers in semantic HTML, preferably with accessible `details/summary` behavior. The answer text must be available without an interaction or client-only bundle.

Do not add FAQ schema for expected Google rich-result benefit; this commercial site is not in the government/health eligibility group.

### 8. Strengthen team E-E-A-T

Add short bios, responsibilities, relevant experience, dated product milestones, and a clearer “Why did we build SnappyStrip?” story. Link each person to verified professional profiles and connect them through schema.

### 9. Improve mobile usability

- Give the hamburger, logo, Back link, social icons, and drawer rows at least 48×48 CSS-pixel hit areas.
- Use at least 16px for body/supporting text.
- Simplify the tablet navigation state.
- Add a restrained team-page “Create a strip” CTA.

### 10. Build real proof

Add only evidence that exists:

- User testimonials with permission
- Event examples and before/after strips
- Partner/venue case studies
- Usage or output metrics with dates and methodology
- Short demo video and annotated screenshots

## Low — backlog

### 11. Add `llms.txt`

After the main content, schema, and entity work, publish a concise optional `llms.txt` that points to the homepage, team, privacy, terms, and core help content. Its absence is not an indexing blocker.

### 12. Consider IndexNow

Implement only after canonical URLs are stable. It is useful for faster discovery in supporting engines, not a replacement for crawlable links and sitemaps.

### 13. Improve measurement

Configure:

- Google Search Console
- GA4 organic landing-page reporting
- PageSpeed Insights / CrUX API
- Bing Webmaster Tools
- Moz or another backlink source
- Production RUM for LCP, INP, and CLS

## Authority-building track

Common Crawl/basic verification was insufficient to score the backlink profile. Build legitimate links instead of manufacturing anchors:

1. Publish a photo-strip print-size guide, event-photobooth checklist, template gallery, and photo-retention explainer.
2. Partner with photographers, venues, DJs, event planners, and wedding creators on real case studies.
3. Create consistent brand profiles, especially a LinkedIn organization page and useful demo videos.
4. Prefer branded or naked-URL anchors.
5. Do not disavow links without identified toxic domains or a manual-action reason.

## Verification checklist

After deployment:

- Crawl `/`, `/team`, `robots.txt`, and `sitemap.xml`.
- Verify every canonical/sitemap URL returns direct `200`.
- Validate exactly one H1 and one responsive content tree per page.
- Validate JSON-LD and confirm it is visible to URL Inspection.
- Run three mobile Lighthouse tests per page.
- Test desktop/laptop CTA visibility.
- Test mobile hit targets and font sizes.
- Submit the sitemap and inspect both URLs in Search Console.
- Establish a 28-day baseline for impressions, clicks, CTR, queries, indexed pages, and field CWV.
