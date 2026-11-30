# Mobile Performance QA Review

Date: 2026-07-06
Scope: fresh QA pass after the latest upload/edit features. Focus is mobile frontend speed, runtime cost, image/canvas work, and optimization risks. Desktop responsiveness and non-mobile flows were intentionally not reviewed deeply.

## Verification Snapshot

- `npm run build` passed on Next `16.2.9` / React `19.2.4`.
- Build warning remains: Next inferred the workspace root as `C:\Users\reyna` because another `package-lock.json` exists above this repo. Set `turbopack.root` in `next.config.ts` or remove the parent lockfile if it is not needed.
- `npm run lint` now has 0 errors and 4 warnings.
- All `src/app/**/page.tsx` route wrappers are now Server Components. This is a good improvement from the previous review.
- Camera capture, generated download output, and most custom filters now use Blob/object URLs instead of large base64 strings. This is also a good improvement.

## Highest Priority Fixes

### 1. Replace the huge title SVGs

Largest assets in `public`:

- `public/ui/upload-title.svg`: ~75.3 MB
- `public/ui/retake-title.svg`: ~6.77 MB
- `public/ui/photobooth-title.svg`: ~5.01 MB

Current usages:

- `src/components/upload/mobile/page.tsx:99`
- `src/components/retake/mobile/page.tsx:22`
- `src/components/photobooth/mobile/page.tsx:274`

This is still the biggest mobile load problem. `/upload` marks the 75 MB SVG as `priority`, so a first-time mobile visitor can pay a very heavy download, parse, and memory cost for a small title graphic.

Suggested fix:

- Re-export these assets from the design tool with simplified paths.
- Prefer small transparent PNG/WebP/AVIF for decorative title art.
- Target under 150 KB each unless there is a clear reason.
- Keep `priority` only for reduced assets that are actually above-the-fold LCP candidates.

### 2. Optimize the gallery marquee

`src/components/ui/marquee.tsx` still duplicates all gallery images into 48 rendered image nodes and eager-loads them:

- `src/components/ui/marquee.tsx:11`
- `src/components/ui/marquee.tsx:45`
- `src/components/ui/marquee.tsx:67`
- `src/components/ui/marquee.tsx:91`

The marquee also runs `requestAnimationFrame` continuously and calls `forceRender` during drag.

Suggested fix:

- Use `next/image` or pre-compressed mobile image variants.
- Do not eager-load every gallery image. Load only initially visible images eagerly, then lazy-load the rest.
- Pause animation with `IntersectionObserver` when offscreen.
- Respect `prefers-reduced-motion`.
- Remove `forceRender` during drag; update the track transform imperatively like the animation loop already does.

## Mobile Runtime Improvements

### Camera capture is still high quality for intermediates

`src/components/ui/camera.tsx` requests ideal `1920x1080` and captures JPEG at `0.95`.

That is better now because it uses `toBlob`, but multiple captures plus filtering plus final composition can still be heavy on mobile.

Suggested fix:

- Use lower intermediate quality, around `0.85-0.9`, then reserve higher quality for final export.
- Consider a capture-size preset per strip mode.
- Keep final export dimensions high, but avoid carrying unnecessarily large intermediate images through every step.

### Filtering can still block the main thread

Custom filters now scale to `FILTER_MAX_DIMENSION = 1280` and output JPEG object URLs, which is a good step. Remaining costs:

- Pixel loops still run on the main thread in `src/lib/apply-image-filter.tsx`.
- Filter changes process all original photos at once.

Suggested fix:

- Cache filtered results by `photoUrl + filterName`.
- Disable or show pending UI while filters are applying.
- Move custom pixel work to an `OffscreenCanvas` worker later if filtering still feels sticky on real phones.

### Framer Motion should be measured

`framer-motion` is used in:

- `src/components/landing/mobile/hero/page.tsx`
- `src/components/download/mobile/page.tsx`

This may be fine, but for simple curtain/intro movement it can be a noticeable mobile JS cost. Confirm with a route-level bundle analysis before removing it.

Suggested fix:

- Run Next's analyzer and check whether `framer-motion` is only on routes that need it.
- If it is a top client bundle contributor, replace simple animations with CSS or dynamically import the animated overlay.

## Image and Asset Notes

Raw `<img>` warnings are still present:

- `src/components/ui/marquee.tsx:91`
- `src/components/ui/upload-container.tsx:212`
- `src/components/ui/uploaded-photo-frame.tsx:306`

For blob URLs and transform-heavy previews, raw `<img>` can be acceptable because `next/image` cannot optimize local Blob URLs. For public gallery assets, prefer `next/image` or pre-generated mobile variants.

Other large assets worth compressing:

- `public/carousel/photo24.jpg`: ~1.57 MB
- `public/carousel/photo18.jpg`: ~0.4 MB
- `public/ui/hero-snappy.png`: ~0.27 MB

Suggested asset budget:

- Decorative mobile UI asset: under 150 KB.
- Gallery image displayed small: under 100-200 KB.
- Any individual asset over 250 KB should be intentional and reviewed.

## Next.js Configuration Comments

`next.config.ts` currently only enables React Compiler.

Suggested additions:

- Set `turbopack.root` to the repo root to fix the workspace-root warning.
- During optimization work, enable/run Next's built-in route analyzer to identify route-level client bundle causes.

## Resolved Since Previous QA

- React Compiler lint errors in `upload-container.tsx` and `uploaded-photo-frame.tsx` are fixed.
- Upload drag/zoom now commits the final transform to Zustand on pointer up/cancel instead of writing to the store on every pointer move.
- Object URL creation/revocation is centralized in `src/lib/object-url.ts`.
- `cc-gram` and its dynamic filter branch have been removed.
- `src/app/**/page.tsx` files are no longer marked `"use client"`, so route shells can stay server-rendered.
- Camera capture uses `canvas.toBlob` and object URLs.
- Most custom filter output uses resized JPEG object URLs.
- Download export uses `canvas.toBlob` and revokes old download URLs.
- Uploads now have a 5 MB guard before entering the session state.

## Suggested Fix Order

1. Replace `upload-title.svg`, `retake-title.svg`, and `photobooth-title.svg`.
2. Optimize the gallery marquee loading/animation.
3. Add route bundle analysis and review `framer-motion`, `lucide-react`, and editor routes.
4. Consider filter-result caching by `photoUrl + filterName` if filter switching still feels sticky on phones.
