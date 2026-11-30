# SnappyStrip Free-Tier Scaling Plan

**Status:** Core application changes implemented locally; Cloudflare/DNS production rollout pending  
**Prepared:** 2026-08-17  
**Primary constraint:** Keep development/hosting cost at $0 while reducing SnappyStrip's Vercel Edge Request usage enough to support materially more users.

## 1. Executive decision

Use a staged hybrid architecture:

1. Stop the current speculative route and image warming first. It is the clearest source of avoidable Vercel requests and can be changed with low architectural risk.
2. Consolidate the three concurrently mounted mobile/tablet/desktop trees so hidden layouts no longer load images, run effects, or repeat API calls.
3. Serve build-owned UI images and export templates from a dedicated Cloudflare Worker Static Assets project, not from Vercel and not from R2.
4. Keep authenticated pages, token routes, email, collection mutations, and other low-volume server operations on Vercel initially.
5. If the optimized hybrid still projects above the Vercel Hobby ceiling, validate the whole Next.js app on Cloudflare Workers with OpenNext in a staging proof of concept before moving production traffic.

This order preserves the working application, delivers the largest request reduction early, and avoids committing immediately to a high-risk runtime migration.

### 1.1 Implementation checkpoint (2026-08-17)

Implemented and verified in the working tree:

- Removed the global route/image preloader and disabled automatic prefetch on broad navigation/footer links.
- Made `/` and `/download` prerender as static routes.
- Changed `/`, `/team`, `/collection`, and `/download` to mount one viewport-specific application tree and made collection reads single-flight.
- Reduced prerendered homepage image elements from 106 to 33 and `/team` from 83 to 28; homepage HTML fell from about 259 KiB to about 103 KiB.
- Changed collection JSON to return ownership-validated, one-hour signed R2 preview URLs instead of sending preview bytes through Vercel.
- Added `cloudflare-static-assets/`, which stages the 318 build-owned public files, applies conservative cache/CORS headers, and passes a Wrangler deployment dry run.
- Added `NEXT_PUBLIC_USE_CLOUDFLARE_STATIC_ASSETS`. When enabled in a test production build, generated HTML contains direct `/ui/...` URLs and no `/_next/image` URLs.

Local verification completed: normal and asset-opt-in production builds pass, the four priority routes remain static, all changed files lint with zero errors, the asset limit checks pass for 319 staged files (including `_headers`), and Wrangler accepts the route configuration in dry-run mode. Interactive browser QA remains required because the browser-control surface was unavailable in this session.

Production was intentionally left unchanged. A live DNS check showed that `www.snappystrip.app` currently resolves directly to Vercel. The Worker routes cannot intercept same-origin asset paths until the domain is an active Cloudflare zone and the `www` DNS record is proxied. The flag must stay `false` until the Worker routes are live and verified.

## 2. Important constraint: what "$0" can and cannot mean

Vercel Hobby currently includes **1,000,000 Edge Requests per month**. Every request that reaches Vercel counts, including cached pages, static assets, `/_next/image` variants, JavaScript, CSS, API routes, redirects, and error responses. CDN caching can save function work and origin transfer, but it does not make the Edge Request itself free.

Vercel also states that Hobby is for **personal, non-commercial use**. If SnappyStrip becomes a commercial service, maintaining a $0 Vercel Hobby deployment is not a compliant long-term target even if the technical quotas are not exceeded.

Provider free tiers can change. The plan therefore treats $0 as an operating target with measurable ceilings and a tested escape path, not as a permanent guarantee.

## 3. Baseline findings (before implementation)

### 3.1 Production build shape

The repository is on Next.js `16.2.12`. A clean `npm run build` succeeds.

Most UI routes are prerendered. The important request-time UI surface is:

- `/` because it reads `searchParams` to process authentication redirects.
- `/download` because it performs a server-side physical-print role check.
- `/d/[token]` and its file route because they validate download tokens and create signed R2 URLs.
- `/print/[jobId]` because it enforces the print-operator role.
- The API/auth route handlers for collections, media, email, cleanup, download links, and Supabase auth.

There is no global Next.js middleware/proxy. That is good: every request is not paying an additional middleware execution.

### 3.2 The global preloader is a request multiplier

[`src/components/ui/route-asset-preloader.tsx`](./src/components/ui/route-asset-preloader.tsx) is mounted from the root layout on every page. For every configured destination it does both of the following:

1. Calls `router.prefetch(route)`, which can request an RSC route payload.
2. Calls `fetch(route)` for the full HTML, parses it, finds its images, creates new `Image` objects, and decodes them.

Examples from the current route map:

| Current route | Configured next routes | Extra route-level attempts before navigation | Image elements discovered in destination HTML |
| --- | ---: | ---: | ---: |
| `/` | 5 | Up to 10: five Next prefetches plus five full-HTML fetches | 110 across `/options`, `/use`, `/custom`, `/team`, and `/collection` |
| `/download` | 8 | Up to 16 | 56 across the eight destination pages |
| `/retake` | 5 | Up to 10 | At least 41 across its destination pages |

The exact browser request total depends on HTTP cache state, viewport selection, and Next.js prefetch scheduling. These counts are not being presented as billed production totals. They do prove that one page view can intentionally create many requests for pages the user never visits.

The worst homepage destination is `/team`: its generated HTML currently contains **83 image elements** because all responsive layouts are present.

### 3.3 The current responsive architecture mounts hidden applications

Twenty-one route wrappers currently render mobile, tablet, and desktop component trees together and hide two with CSS. The production homepage HTML contains **106 image elements**. Current local production responses measured:

| Route | Uncompressed HTML | Image elements | Cache behavior |
| --- | ---: | ---: | --- |
| `/` | about 259 KiB | 106 | `private, no-cache, no-store` |
| `/download` | about 98 KiB | 9 | `private, no-cache, no-store` |
| `/team` | about 143 KiB | 83 | prerendered static route |

Hidden trees can still hydrate and run effects. On `/collection`, three responsive page components each mount a `CollectionContainer`; each container can load `/api/collection`. A single collection visit can therefore repeat the same private API request three times before considering retries or imports.

### 3.4 The build-owned asset surface is a good offload candidate

The current `public/` inventory is:

- 318 files.
- About 107.25 MiB total.
- 169 WebP, 93 PNG, 30 JPG, and 25 SVG files.
- Largest individual files are about 7.39 MiB.
- `premade/` and `collab/` account for about 97 MiB, mostly action-time export templates.

This is comfortably below the current Cloudflare Workers Free static-asset limits of 20,000 files and 25 MiB per file. Cloudflare states that requests served directly as Worker Static Assets are free and unlimited and that there is no additional asset storage charge.

R2 should remain the private/user-media store. It is not the preferred home for build-owned UI assets because its current free tier includes 10 million Class B reads per month, after which reads are metered. Worker Static Assets provide the better request-cost model for immutable application art.

### 3.5 Other request sources

- `next/image` currently emits Vercel `/_next/image` URLs. Moving only the source files to Cloudflare would not help if the browser still requests the optimized result through Vercel.
- A fresh static route currently references roughly 15-18 unique Next.js chunks, two CSS files, and two local fonts. These stay on Vercel in the first migration and remain part of the first-visit request budget.
- Vercel Analytics adds normal page-view traffic. It should be measured, but it is much smaller than the current image/route warming fan-out.
- The Cloudflare cleanup Worker calls the Vercel cleanup endpoint hourly, while `vercel.json` also schedules a daily cleanup. This is only about 750 requests per month and is not a priority compared with browser traffic.
- Collection asset bytes are currently proxied through `/api/collection/assets/[assetId]`, causing a Vercel Edge Request, function invocation, R2 read, and Vercel response for every private custom-design preview.

## 4. Cost and capacity model

Use **Vercel Edge Requests per completed user session**, not page views alone, as the primary efficiency metric.

```text
supported monthly sessions = usable monthly Vercel request budget / p95 Vercel requests per session
```

Reserve at least 30-35% of the one-million-request Hobby allowance for bots, previews, retries, errors, cron traffic, and growth. With a working budget of 650,000 requests:

| p95 Vercel requests/session | Approximate monthly session capacity |
| ---: | ---: |
| 100 | 6,500 |
| 50 | 13,000 |
| 25 | 26,000 |
| 10 | 65,000 |
| 5 | 130,000 |

These are sessions, not unique users. The production baseline must establish sessions per user before translating this into MAU capacity.

## 5. Target architecture

| Traffic type | Target service | Reason |
| --- | --- | --- |
| Build-owned images, SVGs, fonts, and export templates | Route-scoped Cloudflare Worker Static Assets on `www.snappystrip.app` | Preserves existing same-origin URLs and canvas behavior while preventing matching requests from reaching Vercel. |
| Static and client-rendered application pages | Vercel initially | Lowest-risk transition; most are already prerendered. |
| `/_next/static` JavaScript and CSS | Vercel initially; browser/service-worker cached | Avoids a fragile two-provider build artifact deployment in the first release. |
| Supabase auth and database | Supabase | Existing architecture; direct browser access where security policies already allow it. |
| Private and temporary user media | Cloudflare R2 | Existing storage, signed upload/download flow, free egress. |
| Email, token validation, protected mutations, print authorization | Vercel Functions initially | Small, security-sensitive dynamic surface. |
| Cleanup scheduling | Cloudflare Worker | Existing hourly scheduler; later move cleanup work off Vercel if worthwhile. |

The long-term optional target is the same Next.js application on Cloudflare Workers through OpenNext, with static assets served without Worker invocation and only SSR/API requests consuming the Workers Free dynamic request allowance.

## 6. Phased implementation plan

### Phase 0 - Measure and create an emergency control

**Goal:** Establish evidence from production and make the largest speculative behavior independently disableable.

1. In Vercel Usage and Observability, capture the current 30-day and 7-day values for:
   - Edge Requests by route.
   - Cache hit/miss status.
   - Static versus dynamic paths.
   - Verified bot traffic where the Hobby view exposes it.
   - Function invocations by route.
   - Image Optimization usage.
   - Production versus preview traffic.
2. Record browser network traces for these clean-cache flows on mobile and desktop:
   - `/` with no navigation for 15 seconds.
   - `/` to `/options`.
   - Full local photobooth flow to `/download`.
   - Full upload flow to `/download`.
   - Logged-in `/collection`.
   - `/d/[token]` preview and file download.
3. Count Vercel-hosted requests separately from Supabase, R2, and other origins.
4. Add a temporary deployment-time kill switch around route/image warming so it can be disabled without reverting unrelated code.
5. Set operating thresholds:
   - Warning: projected monthly Edge Requests reaches 50% of the Hobby cap.
   - Release block: projected usage reaches 70%.
   - Emergency action: projected usage reaches 85%.

**Immediate recommendation:** Disable the current global preloader at the first implementation opportunity. Do not wait for the Cloudflare asset migration.

**Exit gate:** A repeatable baseline spreadsheet or JSON report exists, and the preloader can be turned off independently.

### Phase 1 - Eliminate speculative request amplification

**Goal:** A page view must not load unrelated pages or their images without strong user intent.

1. Remove `warmRouteImages`, the full-page `fetch(route)`, DOM parsing, and cross-route image decoding from the global preloader.
2. Remove the global `router.prefetch()` fan-out.
3. Rely on Next.js automatic prefetch only for a small number of genuine next-step links.
4. Set `prefetch={false}` on:
   - Footer and legal links.
   - Navbar items that are not the next task step.
   - Dense lists and collections.
   - Token, auth, download-file, and print routes.
5. For high-confidence primary CTAs, use one intent-based prefetch on hover, focus, or touch. Never prefetch a route merely because the current route mounted.
6. Respect `navigator.connection.saveData`, offline state, and low-bandwidth connections before any optional prefetch.
7. Do not preload or warm premade/collaboration export originals. Fetch them only when the user selects the relevant design or starts an export.
8. Keep only one active LCP image eager/high-priority per viewport. Remove priority/preload from hidden and below-fold art.

**Verification:**

- A homepage left idle for 15 seconds makes no requests for `/options`, `/use`, `/custom`, `/team`, or `/collection`.
- `/download` makes no requests for its eight mapped destinations before user intent.
- Navigations still feel acceptable under Fast 3G and mobile CPU throttling.
- `npm run build`, lint, and the core browser flows pass.

**Exit gate:** Zero full-HTML route warming and zero cross-route image warming remain in the app.

### Phase 2 - Render one responsive application and deduplicate data access

**Goal:** Hidden responsive variants must not create network, hydration, or media work.

Prioritize routes in this order:

1. `/` because it has 106 image elements and is the largest acquisition surface.
2. `/team` because it has 83 image elements and is eagerly warmed from `/` today.
3. `/collection` because hidden variants can repeat authenticated API reads.
4. `/download` because it is a high-value workflow endpoint and currently dynamic.
5. `/d/[token]`, edit routes, save/customize, and the remaining triple wrappers.

For each route:

1. Build one semantic component tree with responsive CSS.
2. Split only the genuinely different visual fragments, not the whole page/application.
3. Keep viewport-dependent JavaScript in the smallest client boundary.
4. Lift state and data loading above visual variants so one route performs one read.
5. Add an in-flight request deduper for private reads that can be requested by more than one component during the transition.
6. Ensure effects are attached once, particularly auth subscriptions, collection loads, image preparation, media listeners, and modal state.
7. Add accurate `sizes` to responsive images. Only seven `sizes` usages were recorded in the existing performance audit despite more than 200 `next/image` elements.

Specific collection acceptance criteria:

- Exactly one `GET /api/collection` on initial logged-in load.
- Guest-to-account import is single-flight and idempotent.
- Rename/delete/save still update every visible part of the UI without refetch loops.

**Exit gate:** The four priority routes no longer mount three full client trees, and no hidden tree performs network work.

### Phase 3 - Move build-owned assets off the Vercel edge

**Goal:** Requests for public application art do not count against Vercel Edge Requests.

#### 3.1 Create the static asset service

1. Create a separate asset-only Cloudflare Worker Static Assets project, for example `snapstrip-static-assets`.
2. Put `snappystrip.app` on Cloudflare DNS and proxy the `www` record while retaining Vercel as the application origin.
3. Attach only the build-owned path patterns (`/ui/*`, `/premade/*`, `/collab/*`, `/carousel/*`, `/fonts/*`, and the known root SVG files) as Worker routes. Do not route `/`, `/_next/*`, APIs, auth, tokens, or print paths through this asset Worker.
4. Deploy the build-owned asset tree without a Worker script on the request path. Static matches must be served directly as assets.
5. Add an asset `_headers` file that provides:
   - Correct MIME types through the platform defaults.
   - `Access-Control-Allow-Origin: *` for public images/fonts used cross-origin.
   - `X-Content-Type-Options: nosniff`.
   - `X-Robots-Tag: noindex` for the asset host.
   - Long immutable browser caching only for fingerprinted/versioned paths.
6. Keep the current mutable filenames on a short browser cache with `stale-while-revalidate`; add content hashes or release-versioned paths before adopting one-year immutable caching.
7. Keep the previous asset release available during rollout so a Vercel rollback does not reference missing files.

#### 3.2 Change application asset resolution

1. Preserve existing same-origin public paths so hundreds of asset references and canvas consumers do not need a cross-origin rewrite.
2. After the Worker routes are verified, set `NEXT_PUBLIC_USE_CLOUDFLARE_STATIC_ASSETS=true` and redeploy the application.
3. The flag sets `images.unoptimized`, causing `next/image` to emit the direct public path instead of Vercel's image optimizer. Generate responsive variants at build time later if direct source bytes become a bandwidth/performance bottleneck.
4. Do **not** leave migrated assets behind Vercel's default `/_next/image` loader. That would still consume a Vercel Edge Request for every selected width.
5. Preserve local blob/data URLs and signed R2 URLs; the static-asset switch must never rewrite them.

#### 3.3 Canvas and editor safety

Asset delivery changes can break canvas rendering if same-origin routing or CORS is misconfigured. Validate every rendering path:

- Minimalist strip export.
- Premade templates.
- Collaboration templates.
- Custom strip creation.
- PNG/JPEG download.
- Video rendering.
- QR/email attachment generation.
- Physical-print sheet composition.

An export must never fail with a cross-origin canvas security error.

#### 3.4 Keep `/_next/static` on Vercel initially

Do not set `assetPrefix` in the first asset migration. Next's own documentation requires the exact `.next/static` build output to exist on the configured CDN. Coordinating independently rebuilt Vercel and Cloudflare artifacts creates rollback and missing-chunk risk.

If Next chunks later dominate the remaining Vercel budget, either:

- Deploy one exact prebuilt artifact atomically to both providers with previous versions retained, or
- Proceed to the OpenNext Cloudflare deployment in Phase 5.

**Exit gate:** Browser traces show zero requests to Vercel `/_next/image` for migrated build-owned art, and direct root `public/` paths have Cloudflare response headers rather than Vercel response headers, while every editor/export flow remains correct.

### Phase 4 - Shrink the Vercel dynamic and private-media surface

**Goal:** Vercel receives only real page navigations and deliberate server actions.

1. Make `/` static:
   - Configure Supabase flows to return through `/auth/callback` rather than relying on auth query parameters at `/`.
   - Retain a tested client-side fallback for legacy/expired links.
   - Remove root `searchParams` access after the auth redirect matrix passes.
2. Make `/download` static:
   - Load the physical-print capability client-side after authentication, or call the existing role RPC from an appropriate authenticated client.
   - Continue enforcing print authorization on `/print/[jobId]`; hiding/showing the button is not the security boundary.
3. Collapse the duplicate expired page under `[token]` onto the existing static `/d/expired` route where behavior allows it.
4. Stop proxying private collection image bytes through Vercel:
   - Validate asset ownership while building `/api/collection`.
   - Return short-lived signed R2 preview URLs in that private, non-cacheable response.
   - Remove normal browser dependence on `/api/collection/assets/[assetId]`.
5. Keep the presigned direct-upload path as the default. The server-proxied multipart upload is a compatibility fallback, not the normal flow.
6. Coalesce auth refresh/retry behavior so one failed request does not become several route/API requests across mounted components.
7. Implement the bounded public-shell service-worker caching already designed in [`VERCEL_ANALYTICS_PWA_IMPLEMENTATION_PLAN.md`](./VERCEL_ANALYTICS_PWA_IMPLEMENTATION_PLAN.md), but only after the global preloader has been removed. Keep all `/api`, auth, token, signed URL, R2 user media, and collection data network-only.
8. Low priority: move cleanup execution itself into the Cloudflare Worker or another safe scheduled backend, then remove duplicate Vercel cron traffic. Do not place the Supabase service role in browser code.

**Exit gate:** `/` and `/download` are prerendered, a collection visit performs no Vercel media-byte proxy requests, and private responses remain uncached.

### Phase 5 - Conditional Cloudflare/OpenNext proof of concept

**Trigger:** After Phases 1-4, projected Vercel usage is still above 65-70% of the Hobby cap or traffic growth will cross it within two months.

Cloudflare's current Next.js guide and OpenNext documentation state that Next.js 16 App Router, Route Handlers, SSR, SSG, `next/after`, and most other needed features are supported. Static asset requests are free and unlimited. The Workers Free plan currently allows 100,000 dynamic requests per day, but has important constraints including a 3 MiB compressed Worker size and 10 ms CPU time per request.

Build a staging deployment and require all of the following before considering production:

1. The compressed Worker is under the Free plan's 3 MiB limit.
2. All routes pass in `workerd` preview, not only `next dev`.
3. Supabase cookie auth, OAuth callback, password recovery, and sign-out work.
4. R2 signed upload/download and collection media work.
5. `next/after` email cleanup work is confirmed.
6. SMTP via `nodemailer` works in the Workers runtime; if not, keep email on a small Vercel endpoint or move to an HTTP email provider within its free allowance.
7. Replace `@vercel/firewall`-specific rate limiting before moving the relevant endpoints.
8. Prefer native R2 bindings over shipping the AWS S3 SDK if Worker size or CPU is tight.
9. All security and abuse limits remain fail-closed.
10. A DNS rollback to the known-good Vercel deployment is documented and rehearsed.

Do not combine this runtime migration with the responsive refactor or asset-origin migration in one release.

## 7. Request budgets and acceptance metrics

The Phase 0 trace establishes the actual baseline. The following are proposed release budgets:

| Flow | Proposed budget after Phase 3 | Notes |
| --- | ---: | --- |
| Fresh anonymous homepage, idle 15 seconds | At most 25 Vercel-hosted requests | Includes HTML, Next chunks/CSS/fonts, and analytics; build-owned art must come from Cloudflare. |
| Repeat homepage visit | At most 5 Vercel-hosted requests | Assumes valid browser/service-worker caches; verify across Safari and Chrome. |
| Homepage to first editor screen | No unused destination route requests | Every route payload should correspond to intent or actual navigation. |
| Full create/upload to download workflow | At most 40 Vercel-hosted requests | Excludes direct R2/Supabase/Cloudflare requests but includes deliberate APIs. |
| Logged-in collection initial load | One collection JSON request; zero Vercel image proxies | Signed R2 preview URLs are returned in the private collection response. |
| Idle page after load | Zero recurring Vercel requests | No polling or remount loops. |

Project-level success targets:

- At least an 80% reduction in p95 Vercel Edge Requests per completed session from the Phase 0 baseline.
- Projected 30-day Vercel Edge Requests at or below 650,000 under current traffic.
- At least 35% headroom at the expected two-month traffic level.
- No regression in export correctness, authentication, collection integrity, or download security.
- Mobile LCP and interaction metrics must improve or remain neutral; request reduction must not make primary navigation feel broken.

## 8. File-level implementation map

Likely files/modules to change during implementation:

- [`src/components/ui/route-asset-preloader.tsx`](./src/components/ui/route-asset-preloader.tsx): remove full-page/image warming; possibly replace with a small intent-only helper.
- [`src/app/layout.tsx`](./src/app/layout.tsx): remove the global preloader mount and integrate only bounded caching/analytics behavior.
- [`src/app/page.tsx`](./src/app/page.tsx): make the homepage static after auth redirect changes.
- [`src/app/download/page.tsx`](./src/app/download/page.tsx): move the UI capability check out of the full-page server render.
- Responsive route wrappers under `src/app/` and their `src/components/<route>/{mobile,tablet,desktop}` trees: consolidate progressively.
- [`src/components/ui/collection-container.tsx`](./src/components/ui/collection-container.tsx): single-flight collection loading.
- [`src/app/api/collection/route.ts`](./src/app/api/collection/route.ts): return ownership-validated signed R2 preview URLs.
- [`src/app/api/collection/assets/[assetId]/route.ts`](./src/app/api/collection/assets/[assetId]/route.ts): retire from the normal preview path after compatibility verification.
- [`next.config.ts`](./next.config.ts): only add image loader/remote rules once the asset origin is ready; do not add `assetPrefix` in the first release.
- [`cloudflare-static-assets/`](./cloudflare-static-assets/): asset-only Cloudflare project with Wrangler config, generated `_headers`, and deploy scripts.
- CI scripts: build asset variants, deploy/verify the asset release, then deploy the app that references it.
- Existing PWA/service-worker files described in the separate PWA plan: public-shell caching only after request fan-out is removed.

## 9. QA and rollout strategy

### 9.1 Required functional matrix

Test mobile, tablet, and desktop for:

- Landing, navigation, and legal pages.
- Camera permissions, capture, retake, and editor transitions.
- Uploaded photo flow.
- Minimalist, premade, custom, and collaboration editors.
- Image and video exports.
- Guest save and logged-in collection import.
- Collection load, edit, rename, delete, and custom-design preview.
- Email, QR link, token preview, token expiry, and file download.
- OAuth, password recovery, sign-out, and session refresh.
- Authorized and unauthorized physical printing.

### 9.2 Network and security checks

- Test a fresh browser profile and a warm browser profile.
- Disable cache once to expose accidental request fan-out, then enable it to verify real repeat behavior.
- Verify destination pages are not requested until link intent/navigation.
- Verify build-owned art retains its `www.snappystrip.app` path but carries Cloudflare response headers, not Vercel response headers.
- Inspect rendered image URLs and prove migrated `next/image` elements do not resolve to Vercel `/_next/image`.
- Confirm all cross-origin editor images keep the canvas origin-clean.
- Confirm service-worker caches contain no auth, `/api`, `/d/<token>`, `/print`, Supabase private data, signed URLs, user photos, or R2 responses.
- Confirm asset-host CORS is public only for build-owned files.
- Confirm asset-host paths cannot expose `.next` server output, source maps containing secrets, environment files, or server configuration.

### 9.3 Rollout

1. Deploy Phase 1 alone and compare 24-hour request/session data.
2. Deploy one consolidated route at a time, starting with `/` and `/collection`.
3. Deploy the Cloudflare asset host before changing production URLs.
4. Canary asset-origin changes on a preview domain or release flag.
5. Keep the previous asset release and a same-origin fallback during the observation window.
6. Promote only after editor/export and CORS QA passes.
7. Observe 24-hour and 7-day projections after every phase; do not stack phases before attribution is clear.

## 10. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Navigation feels slower after removing eager prefetch | Intent-prefetch only the primary next CTA; add small `loading.tsx` boundaries; measure under mobile throttling. |
| Asset delivery changes break canvas exports | Same-origin route-scoped delivery, public CORS headers, and export tests for every editor mode. |
| Immutable asset URL serves stale files | Use versioned paths/content hashes and keep prior releases. |
| Cloudflare asset deploy and Vercel app deploy become inconsistent | Publish/verify assets first, then app; retain previous release; do not offload `/_next/static` initially. |
| Private/signed data enters a service-worker cache | Strict network-only exclusions and automated cache inspection. |
| Signed R2 collection URLs leak | Keep collection JSON private/no-store, use short TTLs, validate ownership before signing, and never log or analyze full signed URLs. |
| Bot traffic still consumes Vercel quota | Use Observability's bot/route breakdown, reduce exposed asset traffic first, and apply targeted provider-level blocking only with evidence. |
| The next free-tier bottleneck moves to Supabase or R2 | Monitor all provider limits together; do not declare success based only on Vercel. |
| OpenNext runtime incompatibility | Treat it as a staging POC with explicit size, CPU, email, auth, R2, and rollback gates. |

## 11. Secondary free-tier ceilings to monitor

Optimizing Vercel can expose the next bottleneck. Current published allowances relevant to this app include:

- Supabase Free: 50,000 MAU, 500 MB database size, 5 GB uncached egress, and 5 GB cached egress.
- Cloudflare R2 Standard Free: 10 GB-month storage, 1 million Class A operations, 10 million Class B operations, and free egress.
- Cloudflare Workers Free: 100,000 dynamic Worker requests per day; static asset requests are free and unlimited.
- Vercel Web Analytics: 50,000 events on Hobby according to the current plan table.

Add a monthly capacity check for database growth, Supabase egress, R2 storage/operations, email-provider allowance, and analytics events. The collection's maximum-strip policy and media expiry jobs should remain enforced so user growth does not create unbounded storage growth.

## 12. Definition of done

The scaling work is complete when:

1. Production traces show no global route HTML/image warming.
2. The priority routes mount one responsive application tree.
3. One collection visit produces one collection data read and no Vercel-proxied preview bytes.
4. Build-owned images/templates are served from Cloudflare Static Assets without passing through Vercel Image Optimization.
5. `/` and `/download` are static or have a measured, justified reason to remain dynamic.
6. Private/auth/token/media responses are never publicly cached.
7. All editor, export, email, QR, auth, collection, token, and print QA passes.
8. p95 Vercel requests per completed session falls by at least 80%.
9. The 30-day projection stays below 65% of the Vercel Hobby limit with the expected two-month traffic level.
10. The provider-limit dashboard and a rollback runbook are documented.

## 13. Primary references

All platform limits below were checked on 2026-08-17. Re-check them immediately before implementation.

- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)
- [Vercel pricing](https://vercel.com/pricing)
- [Vercel CDN pricing and usage](https://vercel.com/docs/manage-cdn-usage)
- [Vercel Observability Insights](https://vercel.com/docs/observability/insights)
- [Vercel cache-control guidance](https://vercel.com/docs/caching/cache-control-headers)
- [Cloudflare Workers Static Assets billing and limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
- [Cloudflare Workers Static Assets limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare static asset headers and CORS](https://developers.cloudflare.com/workers/static-assets/headers/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Cloudflare Next.js/OpenNext guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)
- [OpenNext Cloudflare support](https://opennext.js.org/cloudflare)
- [Supabase pricing](https://supabase.com/pricing)
- [Next.js 16 prefetching guide](./node_modules/next/dist/docs/01-app/02-guides/prefetching.md)
- [Next.js 16 Image component guide](./node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md)
- [Next.js 16 CDN asset prefix guide](./node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/assetPrefix.md)
