# SnappyStrip Vercel Analytics, PWA, and Offline Implementation Plan

Status: planning only; no application behavior has been changed yet.

Date: 2026-08-16

## 1. Goals

1. Add Vercel Web Analytics to every normal SnappyStrip page without exposing signed URLs, auth data, email addresses, photo data, or other sensitive values.
2. Make SnappyStrip installable as a Progressive Web App while retaining the existing Next.js application, server routes, Supabase integration, R2 storage, responsive layouts, camera flow, editors, exports, authentication, and physical-print authorization.
3. Add useful offline behavior where the browser platform permits it. All features must continue to work online; network-only features must fail clearly and safely while offline.

## 2. Feasibility decision

PWA installation is fully feasible. Meaningful offline support is also feasible, but not every existing operation can work without a server connection.

The offline target will be:

- An installed user who has completed the initial online installation/cache warm-up can launch SnappyStrip offline.
- The local workflow should remain usable offline: select a mode, take photos or choose local files, edit/customize, render the strip locally, and download the local result.
- Existing online behavior remains unchanged when connectivity is available.
- Server-backed operations are identified as online-only and receive a clear offline state rather than an ambiguous fetch error.

The following cannot truthfully be made offline without changing their underlying product semantics:

- Login, signup, OAuth callbacks, password reset, and session verification.
- Account collection loading, saving, editing, or deleting through Supabase/R2.
- Email delivery, QR/share-link creation, signed-link downloads, and media uploads.
- Server-authorized physical-print access.
- Vercel Analytics transmission while the device is offline.

These actions will remain available online. They will not be silently queued because they involve authentication, expiring credentials, rate limits, large media, or actions such as sending email that must not be duplicated.

## 3. Current-state findings

- The app uses Next.js `16.2.12`, React `19.2.4`, the App Router under `src/app`, and Turbopack configuration in `next.config.ts`.
- There is no current manifest, service worker, PWA registration, install UI, or analytics package.
- The root metadata already defines the application name, theme color, icon, Open Graph data, and viewport.
- The existing `RouteAssetPreloader` prefetches the likely next routes and warms their images. This can help runtime caching, but it must not be allowed to fill storage indiscriminately.
- `public/` contains 292 files totaling about 83.6 MiB. A cache-all policy is not acceptable; the largest export PNG and SVG assets must be loaded and cached on demand.
- The active photo session is primarily in an in-memory Zustand store. Guest custom strips use session storage, while physical-print jobs already use IndexedDB.
- Most create/edit/render behavior is client-side. Account storage, email, QR links, download links, authentication, role checks, and R2 media operations are network-backed.
- `/download` currently performs a server-side physical-print permission lookup. It needs special treatment before it can serve as a reliable offline-safe shell.
- `/d/[token]` contains signed tokens. Analytics and offline caches must never retain those raw URLs or responses.

## 4. Architecture decisions

### 4.1 Preserve the existing application architecture

Do not convert the project to a static export. SnappyStrip needs Next.js route handlers, authenticated server rendering, cron cleanup, Supabase, R2, and email APIs. PWA capability will be a progressive layer on the existing deployment.

### 4.2 Use the App Router manifest convention

Create `src/app/manifest.ts` using `MetadataRoute.Manifest`. This is supported directly by the installed Next.js version and avoids maintaining a disconnected JSON file.

### 4.3 Use the Turbopack-specific Serwist integration for offline assets

Use `@serwist/turbopack`, `serwist`, and `esbuild` rather than forcing the application back to webpack. The integration will generate a versioned service worker and precache manifest from the production build while preserving the current Turbopack setup.

Before committing the integration, pin mutually compatible versions and prove `npm run build` on the exact Next.js `16.2.12` toolchain. If that compatibility gate fails, fall back to a small native service worker that provides an offline fallback and runtime caching only; do not change the whole build system merely to obtain offline support.

### 4.4 Apply strict cache boundaries

Only public, same-origin, non-sensitive GET responses may be cached. API mutations, authentication, signed URLs, presigned storage URLs, private collection responses, analytics intake, and user-generated media responses must remain network-only.

### 4.5 Keep offline state progressive

Use `navigator.onLine` only as an immediate UI hint. Actual network errors remain authoritative because browsers can report “online” when the internet or backend is unreachable. Every network-only action needs both proactive disabling when clearly offline and normal error handling when a request fails.

## 5. Phase 0 — Baseline and safety gates

1. Record a clean baseline before modifying the app:
   - `npm run lint`
   - `npm run build`
   - Smoke-test the current camera, upload, edit, save, download, QR, email, auth, collection, and physical-print flows.
2. Keep any pre-existing failures separate from PWA work so the rollout is not blocked by unrelated issues.
3. Capture a production/preview network trace for the main route flows. Confirm which App Router document, RSC, JavaScript, CSS, font, image, and API requests must be available offline.
4. Confirm whether `www.snappystrip.app` is directly served by Vercel or proxied by Cloudflare. If proxied, include Vercel analytics intake paths in the proxy configuration.

Exit gate: the current feature set has a documented working baseline and the production build passes, or all unrelated failures are recorded.

## 6. Phase 1 — Vercel Web Analytics

### Implementation

1. Install the current compatible `@vercel/analytics` package and update `package.json` and `package-lock.json`.
2. Add a small client wrapper, proposed path `src/components/analytics/vercel-analytics.tsx`, which renders `Analytics` from `@vercel/analytics/next`.
3. Add a `beforeSend` privacy policy in that wrapper:
   - Drop events for `/d/*` so signed download tokens are never sent.
   - Drop `/auth/callback` events.
   - Remove query strings and fragments before sending other page-view URLs, including password-recovery and OAuth-related parameters.
   - Do not add custom event properties containing emails, user IDs, asset IDs, filenames, tokens, image data, or strip contents.
4. Mount the wrapper once near the end of `<body>` in `src/app/layout.tsx` so client-side route transitions are included without turning the root layout into a client component.
5. Enable Web Analytics for the correct Vercel project in the Vercel dashboard, then redeploy. This is an account-level step and cannot be completed by a source-code change alone.
6. If the site is behind a proxy, ensure Vercel's generated analytics script and intake paths are forwarded to the Vercel deployment.
7. Update `src/app/privacy/page.tsx` so its Vercel disclosure matches the analytics data actually collected and the URL-redaction policy. Confirm any jurisdiction-specific consent requirement with the site owner before production rollout; do not assume that “cookieless” automatically removes all disclosure or consent obligations.

### Verification

- Confirm the analytics script and page-view request load on a production or Vercel preview deployment.
- Navigate between several App Router pages and confirm page views appear once, not twice.
- Confirm no request is emitted for `/d/<token>` or `/auth/callback`.
- Confirm analytics URLs contain no query strings or fragments.
- Verify analytics failure or ad blocking never affects navigation, camera use, editing, rendering, or downloading.

Exit gate: normal page views appear in Vercel, sensitive routes are excluded, and all application features work with analytics blocked as well as enabled.

## 7. Phase 2 — Installable PWA foundation

### Manifest and metadata

1. Add `src/app/manifest.ts` with:
   - `name`: `SnappyStrip`
   - A concise `short_name` that fits launcher labels.
   - The existing site description.
   - `start_url: "/"`
   - `scope: "/"`
   - `display: "standalone"`
   - `background_color` and `theme_color` aligned with the existing pink/blue visual system.
   - `orientation: "any"` so desktop, tablet, mobile, and device rotation remain supported.
   - Explicit 192x192 and 512x512 icons plus a 512x512 maskable icon.
2. Generate square PWA icons from the existing SnappyStrip artwork, with sufficient safe-zone padding for maskable launchers. The current `src/app/icon.png` is 519x512 and should not simply be mislabeled as a square 512 icon.
3. Add an Apple touch icon (180x180) and appropriate `appleWebApp` metadata to `src/app/layout.tsx` while preserving all existing SEO, Open Graph, font, viewport, and theme metadata.
4. Keep the current favicon and metadata routes unless visual QA shows a conflict.

### Installation behavior

1. Rely on standards-based browser installation first; do not show a forced modal on every visit.
2. Add a small install action only where supported by `beforeinstallprompt`, and hide it after installation or when unsupported.
3. Provide concise iOS “Add to Home Screen” guidance only after an explicit user action because iOS does not support the same install-prompt event.
4. Detect standalone mode to avoid showing install controls inside the installed app.
5. Keep all install UI additive and responsive across the existing mobile, tablet, and desktop layouts.

### Verification

- The manifest returns successfully with the correct content type and absolute icon URLs resolve.
- Chrome/Edge report the app as installable on HTTPS.
- Android and desktop installation launches at `/` in standalone mode.
- iOS/Safari installation uses the correct name, icon, theme, and safe-area layout.
- Browser-tab use remains unchanged for users who never install the app.

Exit gate: SnappyStrip is installable and launches correctly without a service worker changing request behavior yet.

## 8. Phase 3 — Offline service worker and fallback

### Service worker integration

1. Add and version-lock `@serwist/turbopack`, `serwist`, and `esbuild` as development dependencies.
2. Wrap the existing `next.config.ts` with Serwist's Turbopack integration while preserving:
   - `reactCompiler`
   - The current Turbopack project root.
   - The apex-to-`www` redirect.
   - Existing and future Next.js settings.
3. Add the Serwist route handler at `src/app/serwist/[path]/route.ts` and service-worker source at `src/app/sw.ts`.
4. Mount `SerwistProvider` in the root layout with the generated service-worker URL. Verify that its registration scope controls `/`, not only `/serwist/`.
5. Add service-worker response headers where required:
   - JavaScript content type.
   - `Cache-Control: no-cache, no-store, must-revalidate` for the service-worker script itself.
   - A root `Service-Worker-Allowed` scope if the generated route does not already provide it.
   - A restrictive worker CSP compatible with the generated bundle.
6. Add `src/app/offline/page.tsx` as a lightweight branded fallback with actions to retry, return home, or continue any in-memory local work. Mark it `noindex`.
7. Disable service-worker registration in normal development to prevent stale local caches. Test service-worker behavior with a production build and HTTPS preview.

### Cache policy

Use separate named/versioned caches and clean old versions during activation.

| Request class | Strategy | Rules |
| --- | --- | --- |
| Generated Next.js JS/CSS and local fonts | Precache/cache-first | Content-hashed assets only; clean obsolete versions. |
| Manifest, PWA icons, offline page | Precache | Required for install/launch and offline fallback. |
| Core public UI images needed by the active flow | Cache-first with bounds | Cache on demand; cap entries/age and handle quota errors. |
| Same-origin page navigations in the approved local flow | Network-first with cached fallback | Never use this for token, auth, collection-account, or print routes. |
| Large premade/collaboration export assets | Cache on demand with strict limits | Do not precache the entire library. |
| `/_next/image` responses | Stale-while-revalidate or cache-first with bounds | Same-origin only; cap entries and age. |
| `/api/*` | Network-only | Never cache GET or mutation responses by default. |
| Supabase, R2, presigned URLs, email, and QR/download-link traffic | Network-only | Never place private or expiring responses in Cache Storage. |
| `/d/*`, `/auth/*`, `/reset-password`, `/print/*` | Network-only | Show the offline fallback or a feature-specific offline message. |
| Vercel analytics script/intake | Network-only | Analytics failure must be ignored by the app. |

The first allowlisted local-flow routes to validate are `/`, `/options`, `/use`, `/modes`, `/create-mode`, `/create`, `/custom`, `/customize`, `/photobooth`, `/retake`, `/upload-modes`, `/upload`, `/edit-minimalist`, `/edit-premade`, `/edit-uploaded`, `/collab`, `/save`, `/final`, and `/download`. Add a route only after confirming its response contains no personalized or tokenized data.

### Special handling for `/download`

The current `/download` page performs a server-side role lookup. Before caching its shell:

1. Move the physical-print capability check behind an online-only client request or another non-cacheable boundary.
2. Render the normal local download options without depending on that role response.
3. Keep the server-side authorization check on the actual physical-print route/action; the client check is presentation only, never the security boundary.
4. Hide or disable physical printing offline with a clear message.
5. Verify authorized users retain the same physical-print experience online.

### Asset budget

- Do not precache all of `public/`; it is currently about 83.6 MiB.
- Establish a small initial shell budget during implementation, then measure the real installed cache on low-storage mobile devices.
- Cache only the designs and exports a user actually selects.
- Use cache expiration and entry limits, and catch quota failures without breaking the editor.
- Do not cache user-created Blob/object URLs in the service worker.
- Review `RouteAssetPreloader` so it does not warm routes/images while offline or when data-saving is requested, and so its requests cannot bypass the same cache budget and exclusions.

Exit gate: a previously installed/warmed app launches offline, shows a branded fallback for unavailable pages, and never caches private/API/token responses.

## 9. Phase 4 — Functional offline local workflow

### Shared connectivity UI

1. Add a shared `use-network-status` hook and a non-blocking offline banner used across responsive layouts.
2. Centralize online-only action guards so mobile, tablet, and desktop variants show the same behavior.
3. Mark these actions as online-only while disconnected:
   - Login/signup/password recovery/sign-out synchronization.
   - Save to Account and account collection refresh.
   - Email, QR/share link, and remote media upload.
   - Shared signed-link download.
   - Physical printing.
4. Preserve local actions: camera capture, local upload, editing, local rendering, and direct browser download.
5. Provide “Reconnect and retry” behavior; do not auto-submit emails, uploads, or auth requests when connectivity returns.

### Route and media continuity

1. Run the complete capture and upload paths from a cold installed launch after disconnecting.
2. Confirm the route preloader and service worker cooperate without duplicate uncontrolled downloads.
3. Ensure every public design/filter/font required by the selected flow is available before it is used offline, or show that the design needs a connection instead of rendering a broken strip.
4. Confirm object URLs survive normal client-side route transitions and continue to be revoked when no longer needed.
5. Test local PNG and video generation offline. Browser codec/`MediaRecorder` support remains a device capability and should retain the current fallback messages.

### Optional durable draft milestone

Only add this after the same-session offline flow passes.

1. Store an explicit offline draft in IndexedDB, including serializable settings and Blob media, so an accidental reload or PWA restart can recover work.
2. Recreate and revoke object URLs during hydration/cleanup.
3. Version the IndexedDB schema and add a safe migration/clear path.
4. Use `navigator.storage.estimate()` and optionally request persistent storage after a user action; handle denial and eviction.
5. Add expiry and user-controlled deletion so private photos are not retained indefinitely.
6. Keep this separate from the current “Save Temporarily” semantics unless the product explicitly decides to change those semantics.
7. Update the privacy policy before enabling durable draft storage so it accurately states what is stored on-device, for how long, and how the user clears it.

Exit gate: the allowlisted local create-to-download path works offline on supported browsers, and every network-only action is explained without data loss or duplicate side effects.

## 10. File-level change map

Expected direct changes:

- `package.json` and `package-lock.json` — analytics and offline dependencies.
- `src/app/layout.tsx` — analytics wrapper, PWA provider, and install metadata.
- `src/app/manifest.ts` — web app manifest.
- `next.config.ts` — Serwist wrapper and service-worker headers while retaining existing config.
- `src/app/serwist/[path]/route.ts` — generated service-worker route.
- `src/app/sw.ts` — explicit precache/runtime policies and exclusions.
- `src/app/offline/page.tsx` — branded offline fallback.
- `public/icons/*` — correctly sized regular, maskable, and Apple icons.
- `src/components/analytics/vercel-analytics.tsx` — privacy-filtered Vercel Analytics.
- `src/components/pwa/*` and/or `src/hooks/use-network-status.ts` — registration/install/connectivity UI.
- `src/app/privacy/page.tsx` — accurate analytics and, if enabled, durable offline-storage disclosure.
- `src/components/ui/route-asset-preloader.tsx` — respect offline/data-saving state and cache budgets.
- `src/app/download/page.tsx` plus a small access endpoint/hook — offline-safe download shell with online physical-print capability lookup.
- Network-action components under `src/components/download`, `src/components/save`, `src/components/collection`, and `src/components/ui` — consistent offline guards and messages.

Possible later additions:

- `src/lib/offline-draft/*` — IndexedDB draft schema and Blob lifecycle.
- Automated browser tests for manifest, service-worker scope, cache exclusions, offline routing, and analytics redaction.

## 11. QA matrix

### Build and regression

- `npm run lint`
- `npm run build`
- Production server smoke test.
- Verify all current online features before and after service-worker registration.
- Verify the apex-domain redirect does not create a different service-worker scope or duplicate analytics host.

### Installability

- Chrome desktop and Edge desktop.
- Chrome Android.
- Safari iOS/iPadOS using Add to Home Screen.
- Standalone and normal browser-tab display at mobile, tablet, and desktop breakpoints.

### Offline scenarios

- Install online, close, enable airplane mode, and relaunch.
- Navigate through both camera and upload flows offline.
- Capture photo-only and supported video sessions offline.
- Use minimalist, premade, uploaded, custom, and collaboration editors with already cached assets.
- Render and download locally.
- Refresh/restart in the middle of a session and confirm the documented recovery behavior.
- Attempt account save, collection sync, email, QR, auth, signed download, and physical print offline; each must show the intended message and send nothing.
- Reconnect and retry each network-only action once.

### Cache/privacy/security

- Inspect Cache Storage and prove there are no `/api`, `/d/<token>`, auth callback, Supabase, R2/presigned, analytics intake, email, or user-media responses.
- Confirm cache size remains within the agreed budget after visiting the main flows.
- Confirm service-worker updates replace old caches without a reload loop.
- Confirm logout does not leave private HTML/API data in caches.
- Confirm analytics sends no signed tokens, query strings, hashes, emails, user IDs, filenames, or asset IDs.

### Update and rollback

- Deploy two consecutive service-worker versions and verify controlled activation/update messaging.
- Maintain an emergency kill switch that can unregister the worker and clear only SnappyStrip-owned caches if a production cache bug occurs.
- Confirm an old open tab and a newly opened tab both reach a consistent version.

## 12. Rollout order

1. Ship analytics by itself and verify production data/privacy filters.
2. Ship manifest, icons, metadata, and installability without offline request interception.
3. Integrate the service worker on a Vercel preview deployment and exercise the full QA matrix.
4. Enable the offline fallback and conservative static-asset caching in production.
5. Enable the allowlisted local create-to-download route cache after production validation.
6. Consider durable IndexedDB draft recovery only after cache size, browser compatibility, and privacy behavior are stable.

Each phase should be independently reversible. In particular, do not combine the first production service-worker deployment with unrelated feature changes.

## 13. Definition of done

- Vercel Web Analytics records ordinary page views on the production deployment and excludes/redacts sensitive routes and URL data.
- SnappyStrip passes installability checks and installs with correct name, icons, colors, scope, and standalone behavior.
- Every current feature still works online across the supported responsive layouts.
- A previously installed/warmed app can launch offline and complete the supported local photo workflow through direct local download.
- Network-only actions are clearly identified and never silently cached, queued, duplicated, or reported as successful offline.
- Signed URLs, auth responses, private collections, API responses, remote media, and user-created photos/videos do not enter the service-worker cache or analytics payloads.
- Cache growth, service-worker updates, and rollback behavior have been tested on preview and production-like HTTPS environments.
- Documentation states the exact offline limitations so users are not promised impossible server-backed behavior.

## 14. Primary references

- [Vercel Web Analytics quickstart](https://vercel.com/docs/analytics/quickstart)
- [Vercel Analytics advanced configuration and `beforeSend`](https://vercel.com/docs/analytics/package)
- [Vercel Analytics privacy and URL redaction](https://vercel.com/docs/analytics/privacy-policy)
- [Vercel Analytics proxy troubleshooting](https://vercel.com/docs/analytics/troubleshooting)
- [Next.js Progressive Web App guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Next.js App Router manifest convention](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest)
- [Serwist Turbopack integration](https://serwist.pages.dev/docs/next/turbo)
