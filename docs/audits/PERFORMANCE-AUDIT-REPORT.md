# Page Speed and Image Asset QA

Date: 2026-07-27

Audit target: current working tree, including uncommitted `/team`, download-preview, navigation, footer, and authentication changes

Scope: full repository, with production-lab emphasis on page speed, initial image transfer, responsive image behavior, client JavaScript, layout stability, and perceived responsiveness

## Executive verdict

**Overall strict performance budget: FAIL. `/team` asset regression: RESOLVED.**

The requested SVG-to-WebP conversion is complete:

- Eleven active SVGs totaling **187.18 MiB** were replaced by **410.0 KiB** of WebP assets, a **99.79% reduction**.
- The public/font asset footprint fell from **223.50 MiB to 36.71 MiB**.
- `/team` mobile Lighthouse improved from **34 to 96**.
- `/team` mobile transfer fell from **19,514.9 KiB to 687.4 KiB**.
- `/team` mobile TBT fell from **2,225 ms to 74 ms**, and CLS fell from **0.249 to 0**.
- `/team` desktop Lighthouse improved from **70 to 100**, with **529.5 KiB** total transfer, **0 ms TBT**, and **0 CLS**.
- All superseded SVG files were removed and static/runtime scans found zero old references.
- Intrinsic dimensions now match the source artwork, resolving the measured team-photo layout shift.

The `/team` payload is no longer release-blocking. The strict overall budget still fails because homepage mobile LCP remains 5.15 s, the responsive trees and preload storm remain, and `/team` mobile LCP is still slightly above the 2.5 s target at **2.74 s**.

## Conversion update - 2026-07-27

| Asset | SVG baseline | WebP | Reduction |
| --- | ---: | ---: | ---: |
| `team-desktop-blue` | 80.56 MiB | 91.3 KiB | 99.9% |
| `team-help` | 51.89 MiB | 23.8 KiB | >99.9% |
| `team-title` | 52.02 MiB | 22.0 KiB | >99.9% |
| `team-mobile-photo` | 551.7 KiB | 33.3 KiB | 94.0% |
| `team-mobile-pink` | 515.5 KiB | 37.7 KiB | 92.7% |
| `team-desktop-pink` | 553.2 KiB | 59.5 KiB | 89.2% |
| `rey-mascot` | 45.4 KiB | 24.6 KiB | 45.7% |
| `rel-mascot` | 39.7 KiB | 24.8 KiB | 37.4% |
| `desktop-download-snappy` | 503.4 KiB | 38.2 KiB | 92.4% |
| `final-snappy` | 427.3 KiB | 35.6 KiB | 91.7% |
| `machine` | 142.8 KiB | 19.0 KiB | 86.7% |
| **Total** | **187.18 MiB** | **410.0 KiB** | **99.79%** |

The conversion used transparent WebP output at 2x raster density for illustrations and 3x for small title art. Transparency was preserved on every asset that contained transparent pixels; `machine` remains fully opaque, matching its source. Contact-sheet and rendered-page inspection passed at mobile and desktop breakpoints.

## Perceived-navigation follow-up

Landing-section links in the navbar and footer now set a one-navigation skip marker when clicked from a non-landing route. The landing hero honors that marker before paint, suppresses the curtain, avoids the intro scroll lock, and still scrolls to the requested section. Snappy logo links to `/` explicitly clear the marker, so logo navigation continues to play the curtain as requested.

## What remains healthy

The work recorded in the previous audit still passes:

- The seven previously oversized active SVGs remain replaced by WebP files.
- None of the removed SVG paths or files has returned.
- The carousel still makes **zero initial requests and transfers 0 KiB** in both mobile and desktop homepage runs.
- Carousel WebPs remain responsive, dimensioned, lazy-loaded, and below 100 KiB each.
- No active UI SVG is over 100 KiB; the largest remaining active SVG is 54.9 KiB.
- Homepage desktop performance remains strong at **97**, with **1.14 s LCP**, **0 ms TBT**, and **0.040 CLS**.
- The production build and TypeScript check pass.

## Test method and limitations

### Checks run

- Full static scan of `src`, `public`, route wrappers, client boundaries, image props, preloads, responsive sizing, raw image exceptions, dynamic imports, and loading boundaries.
- Raw and gzip asset inventory, including active-reference checks and SVG structure inspection.
- Production build with Next.js 16.2.9 and React 19.2.4.
- TypeScript and ESLint checks.
- Production HTML inspection for all 21 primary UI routes.
- Local production Lighthouse 12.8.2 runs against `next start`.
- Curtain-navigation source, production build, type, lint, and rendered-marker checks. The connected interactive browser was unavailable for the final automated click-through, so this path should receive one manual smoke test before release.

### Lighthouse profiles

Mobile:

- Simulated mobile throttling
- 4x CPU slowdown
- 150 ms RTT
- 1,638.4 Kbps throughput
- Headless Edge 150

Desktop:

- Lighthouse desktop preset
- Headless Edge 150

These are local lab results, not CrUX or production field data. INP is unavailable and is not inferred from TBT. TBT is included only as a lab responsiveness proxy.

## Production Lighthouse results

### Homepage

| Metric | Mobile | Desktop | Target | Status |
| --- | ---: | ---: | ---: | --- |
| Performance | 78 | 97 | Mobile >= 90; desktop >= 95 | Mobile fail |
| First Contentful Paint | 1.23 s | 0.34 s | <= 1.8 s | Pass |
| Largest Contentful Paint | 5.15 s | 1.14 s | <= 2.5 s | Mobile fail |
| Speed Index | 3.29 s | 0.80 s | <= 3.4 s | Pass |
| Total Blocking Time | 170 ms | 0 ms | <= 200 ms | Pass |
| Cumulative Layout Shift | 0.032 | 0.040 | <= 0.1 | Pass |
| Time to Interactive | 5.62 s | 1.17 s | Informational | Mobile slow |
| Total transfer | 1,432.4 KiB | 1,367.2 KiB | <= 1,536 KiB | Pass, narrow margin |
| Image transfer | 844.2 KiB | 984.3 KiB | <= 1,024 KiB | Pass |
| Requests | 67 | 55 | Keep intentional | Review |
| DOM nodes | 1,004 | 1,004 | Reduce | Fail |

The mobile LCP remains the hero mascot. It is not network-size-bound now; its delay is primarily related to the animated hero, duplicated responsive trees, render scheduling, and excessive initial work. The homepage cold-load budget passes by only about **104 KiB** on the mobile profile.

Compared with the last pass:

- Mobile score moved from 81 to 78.
- Mobile LCP moved from 5.0 s to 5.15 s.
- Homepage HTML grew from 200.2 KiB to **211.0 KiB** uncompressed.
- Lighthouse DOM size grew from about 930 to **1,004 nodes**.
- The carousel remains at zero initial requests, so it is not the source of this regression.

### `/team`

| Metric | Mobile | Desktop | Target | Status |
| --- | ---: | ---: | ---: | --- |
| Performance | 96 | 100 | Mobile >= 90; desktop >= 95 | Pass |
| First Contentful Paint | 1.07 s | 0.30 s | <= 1.8 s | Pass |
| Largest Contentful Paint | 2.74 s | 0.71 s | <= 2.5 s | Mobile near miss |
| Speed Index | 1.07 s | 0.30 s | <= 3.4 s | Pass |
| Total Blocking Time | 74 ms | 0 ms | <= 200 ms | Pass |
| Cumulative Layout Shift | 0 | 0 | <= 0.1 | Pass |
| Time to Interactive | 4.51 s | 0.72 s | Informational | Mobile review |
| Total transfer | 687.4 KiB | 529.5 KiB | <= 1,536 KiB | Pass |
| Image transfer | 227.7 KiB | 178.8 KiB | <= 1,024 KiB | Pass |
| Requests | 46 | 33 | Keep intentional | Review |
| DOM nodes | 618 | 618 | Reduce duplication | Fail |

The current mobile LCP is the optimized `team-mobile-photo.webp`. The remaining 0.24 s gap is now a normal render/prioritization issue rather than an oversized-file failure. Desktop passes every measured performance target.

## Repository asset inventory

Inventory includes `public` and `src/app/fonts`.

| Format | Count | Raw size | Over 200 KiB | Over 300 KiB | Over 1 MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| SVG | 36 | 0.48 MiB | 0 | 0 | 0 |
| PNG | 56 | 28.06 MiB | 27 | 22 | 10 |
| JPG | 24 | 4.06 MiB | 3 | 2 | 1 |
| WebP | 100 | 4.09 MiB | 0 | 0 | 0 |
| TTF | 1 | 0.03 MiB | 0 | 0 | 0 |
| **Total** | **217** | **36.71 MiB** | **30** | **24** | **11** |

No active SVG exceeds 100 KiB. All 11 new WebPs are below 100 KiB, including the 2,314x1,018 desktop team illustration.

The 27 premade PNG exports still account for most of the non-team PNG footprint. They remain acceptable only because they are action-time export inputs and are not part of initial route loading. The original carousel JPGs also remain as source assets, while active carousel markup requests only the responsive WebPs.

## Source and route inventory

| Metric | Current | Previous audit | Direction |
| --- | ---: | ---: | --- |
| `next/image` elements | 234 | 189 | Worse |
| Raw `<img>` elements | 22 | 21 | Slightly worse |
| `priority` props | 120 | 104 | Worse |
| `sizes` props | 7 | 4 | Improved, still insufficient |
| `fetchPriority` props | 0 | 0 | Unchanged |
| Explicit lazy loads | 1 | 1 | Unchanged |
| Explicit eager loads | 6 | Not recorded | Review |
| Manual `new Image()` calls | 22 | Present | Unresolved |
| Client-marked files | 113 | 108 | Worse |
| Application dynamic imports | 0 | 0 | Unresolved |
| Triple responsive route wrappers | 21 | 19 | Worse |
| `loading.tsx` files | 0 | 0 | Unresolved |

Next Image defaults to lazy loading, so the single explicit `loading="lazy"` count is not a count of all lazy images. The more important signals are the 120 deprecated `priority` props, 17 homepage image preloads, and only 7 `sizes` props across 234 Next Image elements.

## Route HTML snapshot

Largest production responses:

| Route | HTML, uncompressed | Image tags | Image preloads |
| --- | ---: | ---: | ---: |
| `/` | 211.0 KiB | 106 | 17 |
| `/edit-premade` | 114.6 KiB | 12 | 1 |
| `/edit-minimalist` | 107.1 KiB | 9 | 1 |
| `/team` | 95.5 KiB | 83 | 7 |
| `/modes` | 76.1 KiB | 21 | 5 |
| `/upload` | 65.9 KiB | 8 | 2 |
| `/download` | 63.5 KiB | 9 | 3 |
| `/upload-modes` | 60.2 KiB | 21 | 5 |

The remaining 13 primary routes rendered successfully. No route has a `loading.tsx` boundary.

## Prioritized findings

### P0 - Replace the three giant `/team` SVGs before release

Status: **Resolved**

Implemented:

1. Replaced the three giant team SVGs and eight additional requested/heavy SVGs with WebPs.
2. Preserved transparent backgrounds and rendered adequate 2x/3x source resolution.
3. Kept every replacement below 100 KiB.
4. Updated all application references.
5. Removed all 11 superseded SVG files.
6. Verified mobile and desktop rendering.
7. Re-ran production Lighthouse.

Measured impact: `/team` image transfer fell by **18.4 MiB on mobile** and **39.7 MiB on desktop**.

### P1 - Remove `/team` preload overuse

Status: **Open**

`/team` emits seven image preloads:

- navbar logo
- team title
- team photo
- both mascots
- help artwork
- desktop About background

`team-help.webp` is far below the fold but remains marked `priority` in all three responsive variants. Conversion makes the request small, but it is still unnecessary initial work.

Required direction:

1. Remove `priority` from `team-help`, About-section art, support-section art, and hidden viewport alternatives.
2. After consolidating the responsive route, identify the actual LCP element for each layout.
3. Give only the active LCP candidate `fetchPriority="high"` or a justified preload.
4. Replace deprecated Next.js 16 `priority` usage as components are touched.

The bundled Next.js 16 documentation explicitly deprecates `priority`, warns against preloading multiple possible LCP images, and recommends `loading="eager"` or `fetchPriority="high"` in most cases.

### P0 - Correct `/team` intrinsic image dimensions

Status: **Resolved**

The WebP references now use the source artwork's correct intrinsic ratios:

- team photo: `256 x 396`
- team title: `277 x 49`
- help title: `254 x 60`
- Rey mascot: `342 x 389`
- Rel mascot: `339 x 409`
- desktop blue panel: `1157 x 509`
- desktop pink panel: `1157 x 421`

Mobile and desktop Lighthouse now both report **0 CLS**, down from 0.249 and 0.086.

### P1 - Stop rendering three responsive applications per route

Status: **Open**

Twenty-one wrappers render mobile, tablet, and desktop page trees concurrently and hide two with CSS. `/team` and `/d/[token]` are new additions since the previous audit.

Consequences:

- larger HTML and DOM
- duplicate hydration and state
- duplicate modal/navigation/footer trees
- excess image discovery and preloads
- hidden effects and media elements
- user-specific `/d/[token]` image/video previews rendered three times

For `/d/[token]`, duplicate `<video preload="metadata">` elements can cause redundant metadata/range work depending on browser caching behavior. The signed raw image exception is reasonable, but the route should still render only one responsive media preview.

Required direction:

1. Build one responsive component tree when semantics are shared.
2. Use CSS for layout changes and split only genuinely different subtrees.
3. Keep viewport-specific client logic in the smallest possible boundary.
4. Do not server-render all variants and select after hydration; that still pays duplicate server and client cost and risks layout instability.

### P1 - Reduce the homepage preload storm and mobile LCP delay

Status: **Open**

The homepage still emits 17 image preloads, including below-fold About, Create, Upload, Download, Gallery, Contacts, and desktop-only artwork.

Current homepage:

- 106 server-rendered image elements
- 17 image preloads
- 211.0 KiB uncompressed HTML
- 1,004 DOM nodes
- 5.15 s mobile LCP
- 448.0 KiB mobile script transfer in the Lighthouse run
- 235.7 KiB estimated unused mobile JavaScript

Required direction:

1. Keep high priority on only the actual active-viewport LCP image.
2. Remove `priority` from every below-fold image.
3. Remove manual hero `new Image()` preloading.
4. Reduce animation/render delay for the hero mascot.
5. Return the homepage HTML to <= 100 KiB and compressed JavaScript to <= 200 KiB.

### P1 - Split optional route libraries and reduce client scope

Status: **Open**

There are 113 client-marked files and no application-level dynamic imports. Heavy download work still statically includes optional QR, video rendering, muxing, editor, and animation paths.

Required direction:

1. Dynamically import `qrcode` only on QR intent.
2. Dynamically import `renderStripVideo` and `mp4-muxer` only on video export intent.
3. Load email/upload/donation modal code on intent.
4. Convert static landing and team sections to Server Components.
5. Push `"use client"` to the smallest interactive leaves.

### P2 - Add accurate responsive `sizes`

Status: **Open**

Only 7 `sizes` props exist across 234 Next Image elements. Many images are sized by responsive CSS.

Per the bundled Next.js 16 image guide, missing `sizes` on CSS-responsive images makes the browser assume `100vw`, which can select unnecessarily large candidates and produces a limited `srcset`.

Required direction:

1. Add viewport-accurate `sizes` to responsive hero, team, section, and preview artwork.
2. Prioritize `fill` images and images whose CSS width changes by breakpoint.
3. Verify chosen candidates in the production network panel at 412, 834, and 1440 px.

### P2 - Improve repeat-view caching for build-owned assets

Status: **Open**

Verified production headers:

- direct public assets: `Cache-Control: public, max-age=0`
- optimized team WebP responses: served through `/_next/image`
- hashed Next static chunks: `public, max-age=31536000, immutable`

This matches the bundled Next.js documentation: public assets are mutable by default and cannot safely receive immutable caching without version-safe URLs.

Required direction:

1. Prefer static imports for build-owned UI assets where practical.
2. Otherwise use content-versioned filenames before applying long cache lifetimes.
3. Do not use caching to hide oversized assets; reduce bytes first.

### P2 - Add route-level perceived-performance states

Status: **Open**

No `loading.tsx` files exist.

Add tiny static loading boundaries for heavy routes such as `/download`, `/photobooth`, `/collection`, `/save`, `/customize`, edit routes, and dynamic `/d/[token]`. Use intentional prefetch only for high-confidence next actions.

### P2 - Fix performance-relevant lint failures

Status: **Open**

`npm run lint` reports **5 errors and 33 warnings**.

The two runtime performance errors remain:

- `src/components/ui/create-upload.tsx:113`
- `src/hooks/use-auth-user.ts:21`

Both synchronously update state inside effects and can create avoidable render cascades. The three CommonJS script errors are build hygiene rather than runtime page-speed blockers.

### P3 - Correct the Next.js workspace root warning

Status: **Open**

The build and production server still infer `C:\Users\reyna` as the workspace root because another parent `package-lock.json` exists.

Set the documented `turbopack.root` to the application directory and confirm whether `outputFileTracingRoot` is also required. Do not delete the parent lockfile without confirming ownership.

## Recommended implementation order

### Phase 0 - Completed conversion gate

1. Replaced the six requested team SVGs, both mascot SVGs, and three other active heavy SVGs with WebP.
2. Corrected every converted asset's intrinsic dimensions.
3. Removed the superseded SVG files and verified zero stale references.
4. Re-ran `/team` Lighthouse at mobile and desktop profiles.

### Phase 1 - Structural speed

1. Remove below-fold `/team` `priority` props and retain one deliberate LCP candidate per viewport.
2. Replace triple responsive route trees with one responsive tree.
3. Reduce the homepage preload list from 17 to one deliberate LCP request.
4. Move static landing/team sections back to Server Components.
5. Split optional download and modal libraries behind dynamic imports.
6. Fix the two remaining repository-wide render-cascade lint errors.

### Phase 2 - Perceived navigation and repeat visits

1. Add route `loading.tsx` fallbacks.
2. Add accurate image `sizes`.
3. Use version-safe caching for build-owned public assets.
4. Fix the workspace-root configuration.

### Phase 3 - Re-test and monitor

1. Repeat mobile and desktop Lighthouse for `/` and `/team`.
2. Test 360x800, 412x915, 834x1112, and 1440x900.
3. Test on a real mid-range Android device.
4. Add production RUM for LCP, CLS, and INP.
5. Add CI budgets for route transfer, public asset size, and image preloads.

## Acceptance criteria

Do not close the performance work until all of these pass:

- Mobile Lighthouse performance >= 90.
- Desktop Lighthouse performance >= 95.
- LCP <= 2.5 s.
- TBT <= 200 ms in lab.
- CLS <= 0.1.
- Initial route transfer <= 1.5 MiB.
- Initial route image transfer <= 1.0 MiB.
- Homepage compressed JavaScript <= 200 KiB unless a measured exception is approved.
- Homepage HTML <= 100 KiB uncompressed.
- No active UI asset over 300 KiB without an explicit reason.
- No active UI SVG over 500 KiB.
- No below-fold image is eager-loaded or preloaded.
- At most one primary LCP image is high priority per viewport.
- Responsive images have accurate intrinsic dimensions and `sizes`.
- Hidden responsive variants do not mount effects, media, or duplicate content.
- `npm run build`, `npx tsc --noEmit`, and `npm run lint` pass.
- A real-device interaction pass shows no visible lag on route transitions, team-page load, gallery interaction, photo editing, or download actions.

## Verification status

| Check | Result |
| --- | --- |
| `npm run build` | Pass |
| `npx tsc --noEmit` | Pass |
| `npm run lint` | Fail: 5 errors, 33 warnings |
| Targeted lint for the conversion and curtain-navigation changes | Pass: 0 errors; existing raw-`img` warnings only |
| Primary UI routes | 21 responses returned 200 |
| Static app routes | 20 prerendered UI routes |
| Dynamic UI routes | Homepage and the `/d/[token]` route family |
| `loading.tsx` | 0 |
| Client-marked files | 113 |
| Triple responsive wrappers | 21 |
| Homepage Lighthouse | Mobile 78; desktop 97 |
| `/team` Lighthouse | Mobile 96; desktop 100 |
| Homepage carousel initial requests | 0 |
| Field CWV / INP | Not available |

## Commands used

```powershell
npm run build
npx tsc --noEmit
npm run lint
npx --yes lighthouse http://127.0.0.1:3101/ --only-categories=performance
npx --yes lighthouse http://127.0.0.1:3101/ --preset=desktop --only-categories=performance
npx --yes lighthouse http://127.0.0.1:3101/team --only-categories=performance
npx --yes lighthouse http://127.0.0.1:3101/team --preset=desktop --only-categories=performance
```

Additional repository scans measured:

- raw and gzip asset counts and sizes
- active image references and SVG structure
- image preloads, `priority`, `sizes`, `unoptimized`, and raw `<img>` usage
- client boundaries and dynamic imports
- route HTML, image-node, script, and preload counts
- production resource transfer by type
- cache-control response headers

## Final QA position

The requested artwork regression is resolved. `/team` is now fast and stable in the production lab: mobile scores 96 and desktop scores 100, with zero measured CLS. The app still misses the strict overall performance budget because homepage mobile LCP remains 5.15 s, `/team` mobile LCP remains slightly above target at 2.74 s, and the global triple-responsive architecture plus broad preload strategy continue to add avoidable work. The next release-focused work should be preload cleanup and responsive-tree consolidation, not further compression of the converted assets.
