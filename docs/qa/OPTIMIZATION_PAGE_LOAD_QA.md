# Optimization and Page Load QA

Date: 2026-07-15
Scope: full codebase pass focused on optimization, quickness of page loading, public assets, route structure, client JavaScript cost, and build/lint signals.

## Asset Optimization Update

Resolved on 2026-07-15:

- Replaced active title SVGs with transparent WebP assets:
  - `public/ui/upload-title.svg` -> `public/ui/upload-title.webp`
  - `public/ui/retake-title.svg` -> `public/ui/retake-title.webp`
  - `public/ui/photobooth-title.svg` -> `public/ui/photobooth-title.webp`
  - `public/ui/qr-title.svg` -> `public/ui/qr-title.webp`
- Replaced homepage/modal `hero-title.png` usage with `public/ui/hero-title.webp`.
- Removed the unused oversized SVG preview/title files:
  - `public/ui/hero-title.svg`
  - `public/ui/standard3-snappy-preview.svg`
  - `public/ui/standard4-snappy-preview.svg`
  - `public/ui/ig-snappy-preview.svg`
- Removed now-unreferenced `public/ui/hero-title.png`.
- Public/font asset footprint dropped from about `415.3 MB` to about `37.1 MB`.
- SVG footprint dropped from about `382.17 MB` to about `3.98 MB`.

## Current Highest UI Files

Measured after the asset replacement pass:

- `public/ui` total: about `5.22 MB`
- `public/ui` SVG total: about `3.98 MB`
- `public/ui` PNG total: about `1.05 MB`
- `public/ui` WebP total: about `0.20 MB`

| Asset | Size | Current status |
| --- | ---: | --- |
| `public/ui/collection-title.svg` | 1,776.9 KB | Highest remaining UI SVG; actively used on `/collection` |
| `public/ui/customize-title.svg` | 1,535.7 KB | Second-highest remaining UI SVG; actively used on custom/save flows |
| `public/ui/final-snappy.svg` | 427.3 KB | Medium SVG; used on final screen |
| `public/ui/hero-snappy.png` | 275.1 KB | Homepage hero mascot |
| `public/ui/about-photobooth.png` | 205.1 KB | Used on options/about/use pages |
| `public/ui/machine.svg` | 142.8 KB | Download print-machine artwork |
| `public/ui/download-snappy.png` | 82.8 KB | Download section artwork |
| `public/ui/upload-photo.png` | 74.8 KB | Landing upload section artwork |
| `public/ui/hero-pink.png` | 69.0 KB | Hero supporting asset |
| `public/ui/options-snappy.png` | 66.2 KB | Options screen artwork |
| `public/ui/hero-title.webp` | 51.0 KB | Optimized title replacement |
| `public/ui/grumpy-snappy.png` | 49.7 KB | Contact section artwork |
| `public/ui/gallery-bg.png` | 44.4 KB | Gallery background |
| `public/ui/snappy-logo.svg` | 41.2 KB | Reused logo |
| `public/ui/edit-bg.svg` | 39.2 KB | Editor background |

Next UI asset targets:

- Convert `collection-title.svg` and `customize-title.svg` to WebP, same as the completed title assets.
- Consider rasterizing `final-snappy.svg` if it is purely decorative and does not need SVG scaling.
- Leave the remaining sub-300 KB PNG/SVG files unless a specific page still shows LCP pressure.

## Verification Snapshot

- `next`: `16.2.9`
- `react` / `react-dom`: `19.2.4`
- `npx tsc --noEmit`: passed.
- `npm run lint`: failed with 31 total issues, including 10 errors and 21 warnings.
- `npm run build`: initially failed because the machine ran out of disk space while Turbopack was writing sourcemaps; after clearing generated `.next` output and waiting for space to recover, a second `npm run build` passed.
- Build warning: Next inferred the workspace root as `C:\Users\reyna` because a second lockfile exists at `C:\Users\reyna\package-lock.json`. The repo also has `C:\Users\reyna\snapstrip\package-lock.json`.
- Disk state during QA: C: reached `0 GB` free during the first build attempt. After clearing generated `.next` output from this repo and rerunning, free space recovered enough for a successful build.
- No `src/app/**/loading.tsx` files were found.
- `src/app/**/page.tsx` route wrappers are Server Components, but most imported page bodies are still Client Components.

## Original Asset Inventory

Measured `public` plus `src/app/fonts` before the asset replacement pass:

| Type | Count | Total |
| --- | ---: | ---: |
| `.svg` | 36 | 382.17 MB |
| `.png` | 51 | 27.84 MB |
| `.jpg` | 24 | 4.06 MB |
| `.webp` | 30 | 1.20 MB |
| `.ttf` | 1 | 0.03 MB |

Original public/font payload in repo: about `415.3 MB`.

Large-file thresholds:

- Files over 1 MB: 21
- Files over 5 MB: 7
- Files over 50 MB: 5

Largest files:

| Asset | Size | Current status |
| --- | ---: | --- |
| `public/ui/upload-title.svg` | 75.30 MB | Actively used on `/upload` with `priority` |
| `public/ui/hero-title.svg` | 72.53 MB | Appears unused; homepage uses `hero-title.png` |
| `public/ui/standard3-snappy-preview.svg` | 71.86 MB | Appears unused; WebP preview is used |
| `public/ui/standard4-snappy-preview.svg` | 71.67 MB | Appears unused; WebP preview is used |
| `public/ui/ig-snappy-preview.svg` | 71.51 MB | Appears unused; WebP preview is used |
| `public/ui/retake-title.svg` | 6.77 MB | Actively used |
| `public/ui/photobooth-title.svg` | 5.01 MB | Actively used |
| `public/ui/qr-title.svg` | 3.53 MB | Actively used |
| `public/premade/ig/exports/IGD9.png` | 2.49 MB | Public export asset |
| `public/premade/4strip/exports/S4D9.png` | 2.30 MB | Public export asset |
| `public/premade/ig/exports/IGD2.png` | 2.11 MB | Public export asset |
| `public/premade/4strip/exports/S4D8.png` | 1.75 MB | Public export asset |
| `public/ui/collection-title.svg` | 1.74 MB | Actively used |
| `public/premade/3strip/exports/S3D9.png` | 1.72 MB | Public export asset |
| `public/carousel/photo24.jpg` | 1.57 MB | Gallery image |
| `public/ui/customize-title.svg` | 1.50 MB | Actively used |

The five largest SVGs do not appear to contain base64/data-image payloads. They are giant vector/path assets, which still creates large network, parse, memory, deploy, and disk costs.

## Highest Priority Findings

### 1. Huge SVG assets are the biggest load risk

Status: resolved for the listed title and mode-preview assets. The highest remaining UI asset candidates are now documented in **Current Highest UI Files**.

Original finding: the active title SVGs were much too large for mobile page artwork:

- `src/components/upload/mobile/page.tsx:107` loads `public/ui/upload-title.svg`, a 75.3 MB file.
- `src/components/retake/mobile/page.tsx:29` loads `public/ui/retake-title.svg`, a 6.77 MB file.
- `src/components/photobooth/mobile/page.tsx:433` loads `public/ui/photobooth-title.svg`, a 5.01 MB file.
- `src/components/qr/mobile/page.tsx:34` loads `public/ui/qr-title.svg`, a 3.53 MB file.
- `src/components/collection/mobile/page.tsx:312` loads `public/ui/collection-title.svg`, a 1.74 MB file.
- `src/components/custom/mobile/page.tsx:101` and `src/components/save/mobile/page.tsx:619` load `public/ui/customize-title.svg`, a 1.50 MB file.

Recommended fix:

- Re-export active title art from the design tool with simplified paths, or convert decorative title art to transparent WebP/PNG/AVIF.
- Target under 150 KB per title asset.
- Remove the unused 70 MB SVG preview/title files from `public` if they are no longer referenced.
- Do not mark huge decorative assets as `priority`.

### 2. Build reliability depends on disk headroom and root detection

The first `npm run build` failed with Turbopack ENOSPC while writing `.next/server/chunks/ssr/*.js.map`. Before cleanup, C: had `0 GB` free. A second build passed after generated output was cleared and space recovered, but this still shows the repo is close to local disk limits during production builds.

There is also a Next warning caused by multiple lockfiles:

- Parent: `C:\Users\reyna\package-lock.json`
- Repo: `C:\Users\reyna\snapstrip\package-lock.json`

Recommended fix:

- Keep several GB of disk space free before running production builds.
- Add an explicit `turbopack.root` to `next.config.ts`, or remove the parent lockfile if it is not needed.
- Rerun `npm run build` after the large asset cleanup and compare build time/output.

### 3. Homepage ships too much client-side page code upfront

`src/app/page.tsx` imports all mobile landing sections into the first route:

- `MobileHero`
- `MobileAbout`
- `MobileCreateYourWay`
- `MobileUpload`
- `MobileDownload`
- `MobileGallery`
- `MobileFAQ`
- `MobileContacts`
- `Footer`
- `Navbar`

Most of those section files are marked `"use client"`, including visual/static sections that mostly render images and text. That means the landing page hydrates much more JavaScript than it needs before users reach lower sections.

Recommended fix:

- Keep only truly interactive pieces as Client Components.
- Convert static landing sections to Server Components where possible.
- Dynamically load below-the-fold interactive sections.
- Consider lazy mounting gallery/contact/footer work after the hero and first CTA are interactive.

### 4. Client component surface is broad

The audit found 52 files marked `"use client"`. This is expected for camera, upload, edit, and download flows, but several page-level components and largely static sections are client-rendered because of small effects such as `window.scrollTo`, animation state, or simple accordions.

Recommended fix:

- Push `"use client"` down to the smallest component that actually needs state, effects, browser APIs, or event handlers.
- Replace scroll-reset effects with route-level/layout alternatives where possible.
- Keep static image/text sections server-rendered.
- Split heavy client utilities from initial route components.

### 5. No `loading.tsx` route fallbacks

No `loading.tsx` files exist under `src/app`. Next can still render routes, but dynamic or heavy routes do not get route-level instant feedback during navigation.

Recommended fix:

- Add lightweight `loading.tsx` files for heavy routes such as `/download`, `/photobooth`, `/collection`, `/save`, `/customize`, `/edit-*`, and `/d/[token]`.
- Keep loading UI static and small.
- Use route-level loading states first, then nested Suspense where specific async work needs a fallback.

### 6. Raw `<img>` usage bypasses Next image optimization

There are 13 raw `<img>` elements. Lint warns about these because they can increase bandwidth and LCP risk:

- `src/app/d/[token]/page.tsx:49`
- `src/app/d/[token]/page.tsx:70`
- `src/components/customize/mobile/page.tsx:542`
- `src/components/edit-uploaded/mobile/page.tsx:308`
- `src/components/qr/mobile/page.tsx:52`
- `src/components/save/mobile/page.tsx:638`
- `src/components/ui/collection-container.tsx:170`
- `src/components/ui/create-upload.tsx:276`
- `src/components/ui/marquee.tsx:91`
- `src/components/ui/navbar.tsx:347`
- `src/components/ui/premade-strip-preview.tsx:79`
- `src/components/ui/upload-container.tsx:213`
- `src/components/ui/uploaded-photo-frame.tsx:306`

Some of these are likely object URLs/user-generated images where raw `<img>` may be reasonable. The rest should use `next/image` with explicit dimensions or documented exceptions.

### 7. Invisible/eager/unoptimized preview images

`src/components/ui/mode-preview.tsx` renders all three preview images at once and marks them `loading="eager"` plus `unoptimized`, hiding inactive ones with CSS.

Recommended fix:

- Render only the selected mode preview, or lazy-load inactive previews after idle.
- Remove `unoptimized` unless there is a specific reason.
- Keep the already-good WebP preview assets and delete the giant SVG alternates if obsolete.

### 8. Download route bundles very heavy work into one client component

`src/components/download/mobile/page.tsx` imports all of these at the top level:

- `framer-motion`
- `qrcode`
- `renderPremadeStrip`
- `renderStripVideo`
- `MinimalistEditor`
- upload/email/QR/download flow logic

This route is naturally heavier than others, but it can be split so users do not pay for video rendering, QR generation, and upload helpers until they choose those actions.

Recommended fix:

- Dynamically import `qrcode` only inside QR creation.
- Dynamically import `renderStripVideo` only when video download is requested.
- Consider splitting the print animation from email/QR/upload modals.
- Keep the initial download screen focused on preview and primary actions.

### 9. Gallery images need another compression pass

The gallery has 24 JPG files totaling about 4.06 MB, with `public/carousel/photo24.jpg` alone at 1.57 MB. `src/components/ui/marquee.tsx:91` uses raw `<img>`.

Recommended fix:

- Convert carousel images to WebP/AVIF with mobile-sized dimensions.
- Use `next/image` for gallery images where possible.
- Lazy-load offscreen images.
- Pause marquee work when the gallery is not in view.
- Respect `prefers-reduced-motion`.

### 10. React Compiler/lint errors include performance-relevant cascades

`npm run lint` reports React errors for calling `setState` synchronously inside effects. These can cause cascading renders and are especially relevant on mobile.

Affected examples:

- `src/components/edit-premade/mobile/page.tsx:74`
- `src/components/save/mobile/page.tsx:395`
- `src/components/ui/create-upload.tsx:106`
- `src/components/ui/navbar.tsx:38`
- `src/components/ui/navbar.tsx:106`
- `src/components/ui/navbar.tsx:206`
- `src/hooks/use-auth-user.ts:21`

Recommended fix:

- Move derivable state into render-time derived values.
- Initialize state from props/storage where possible instead of resetting in effects.
- For external subscriptions, set state from subscription callbacks rather than effect bodies.

## Additional Findings

### Premade export PNGs are large and public

Several `public/premade/**/exports/*.png` files are 1 to 2.5 MB each. If these are only needed for generated downloads or templates, they should not necessarily live in the public initial asset surface.

Recommended fix:

- Keep lightweight WebP previews in `public`.
- Move large export originals to private storage, R2, or a non-public build input if users do not need to request them directly.
- If they must remain public, compress or provide smaller mode-specific export variants.

### Font is OK, but WOFF2 would be better

`src/app/fonts/HappySchool.ttf` is small, about 30 KB, and loaded with `next/font/local`. This is acceptable. A WOFF2 export would still be the preferred web format.

### Metadata is still scaffold text

`src/app/layout.tsx` still uses:

- title: `Create Next App`
- description: `Generated by create next app`

This is not a load-speed issue, but it should be cleaned up before launch.

## Recommended Fix Order

1. Delete or replace the unused 70 MB SVGs in `public/ui`.
2. Replace active title SVGs with compressed WebP/PNG/AVIF or simplified SVGs.
3. Free disk space and fix the Turbopack root warning.
4. Rerun `npm run build` after asset cleanup and compare output.
5. Fix lint errors that cause cascading renders.
6. Convert static landing sections from Client Components to Server Components.
7. Split heavy download-only work behind dynamic imports.
8. Add `loading.tsx` for heavy routes.
9. Replace or justify raw `<img>` usage.
10. Compress gallery and large premade public assets.

## Commands Run

```bash
npm run build
npm run lint
npx tsc --noEmit
```

Final build route rendering result:

- `/` is dynamic because it reads `searchParams` and may redirect auth callback params.
- Most app routes such as `/collection`, `/create`, `/customize`, `/download`, `/edit-*`, `/photobooth`, `/save`, `/upload`, and `/use` prerendered as static content.
- Backend/API routes and `/d/[token]` routes are dynamic on demand.

Selected static scans:

```bash
rg -n "<img|next/image|<Image|backgroundImage|url\\(|\\.png|\\.jpg|\\.jpeg|\\.webp|\\.svg|\\.ttf|\\.woff|\\.mp4|\\.webm" src next.config.ts package.json
rg -n "unoptimized|priority|loading=\"eager\"|fetchPriority|preload|new window\\.Image|framer-motion|qrcode|renderStripVideo|renderPremadeStrip" src
```

## Current QA Status

This pass found multiple clear page-load blockers. The single largest opportunity is asset cleanup: the app currently carries hundreds of megabytes of public artwork, with one active upload title asset around 75 MB. After that, the best wins are reducing the landing page client surface, splitting the download route, and restoring a successful production build so route-size regressions can be tracked.
