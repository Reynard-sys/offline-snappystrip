# Tablet UI QA report

Date: 2026-07-22  
Branch/worktree reviewed: `feat/tablet` (including the current uncommitted tablet download and QR work)  
Tablet definition used for this review: Tailwind `md` only, from 768px through 1023px, and components whose `page.tsx` is under a `tablet` folder.

## Result

The current tablet experience is not release-ready. The production build succeeds, but there are three release blockers, several broken navigation paths, duplicate hidden/visible client behavior, and broad touch/accessibility issues.

| Severity | Count |
| --- | ---: |
| Blocker | 3 |
| High | 6 |
| Medium | 12 |
| Low | 6 |
| Total | 27 |

The highest-risk path is:

`Home -> Create/Upload/Custom` -> blank tablet route, or  
`Photobooth -> Download with video` -> invisible modal state + locked scrolling.

## Coverage and method

Statically reviewed all 17 tablet component pages:

- Landing: hero, about, create, upload, download, gallery, FAQ, and contacts.
- Workflow: options, modes, photobooth, retake, edit-minimalist, edit-premade, edit-uploaded, download, and QR.
- Also reviewed their App Router wrappers and shared controls used by the tablet UI.

Checks run:

- `npm run build`: passed.
- Targeted ESLint for tablet components and app pages: passed with warnings.
- Source-level route, state, accessibility, responsive sizing, and effect review.
- In-app browser visual/interaction QA could not be run because no in-app browser was available in this session. Items needing live confirmation are listed at the end.

## Route coverage

CSS visibility is the only thing hiding most mobile and tablet variants. A route with only `block md:hidden` content is therefore blank throughout the requested tablet range.

| Route | Tablet implementation | Tablet result | Reached from tablet UI |
| --- | --- | --- | --- |
| `/` | Yes | Renders | Entry point |
| `/options` | Yes | Renders | Hero/Get Started |
| `/modes` | Yes | Renders | Take a Photo |
| `/photobooth` | Yes | Renders | Modes |
| `/retake` | Yes | Renders | Photobooth |
| `/edit-minimalist` | Yes | Renders | Retake/editor tabs |
| `/edit-premade` | Yes | Renders | Retake/editor tabs |
| `/edit-uploaded` | Yes | Renders | Editor tabs |
| `/download` | Yes | Renders, with blocker states | Editors |
| `/qr` | Yes | Renders | Download |
| `/use` | No; mobile-only wrapper | **Blank** | Two landing create cards |
| `/custom` | No; mobile-only wrapper | **Blank** | Landing custom card and Options |
| `/upload-modes` | No; mobile-only wrapper | **Blank** | Landing Upload and Options |
| `/upload` | No; mobile-only wrapper | **Blank** | Replace actions for uploaded photos |
| `/create-mode` | No; mobile-only wrapper | **Blank** | Edit Uploaded -> Upload Here |
| `/create`, `/customize`, `/collection`, `/final`, `/save` | No; mobile-only wrappers | **Blank if opened at `md`** | Downstream/deep links |

## Blockers

### TBL-001 — Tablet CTAs navigate to blank routes

The tablet landing and workflow visibly offer actions whose destination pages render only mobile markup:

- Landing "Minimal strips" and "Pre-made strips" both link to `/use`; "Custom strips" links to `/custom`: [data/page.tsx](src/components/landing/data/page.tsx#L46), [tablet/create/page.tsx](src/components/landing/tablet/create/page.tsx#L50).
- Landing Upload and Options -> Upload Images link to `/upload-modes`: [tablet/upload/page.tsx](src/components/landing/tablet/upload/page.tsx#L32), [options/tablet/page.tsx](src/components/options/tablet/page.tsx#L65).
- Options -> Custom Layout links to `/custom`: [options/tablet/page.tsx](src/components/options/tablet/page.tsx#L83).
- Edit Uploaded -> Upload Here links to `/create-mode`: [edit-uploaded/tablet/page.tsx](src/components/edit-uploaded/tablet/page.tsx#L803).
- Uploaded-photo Replace actions link to `/upload`: [edit-minimalist/tablet/page.tsx](src/components/edit-minimalist/tablet/page.tsx#L114), [edit-premade/tablet/page.tsx](src/components/edit-premade/tablet/page.tsx#L104), [edit-uploaded/tablet/page.tsx](src/components/edit-uploaded/tablet/page.tsx#L579), [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L263).
- The destination App Router pages contain `block md:hidden` markup and no `hidden md:block lg:hidden` alternative; for example [use/page.tsx](src/app/use/page.tsx#L5), [upload-modes/page.tsx](src/app/upload-modes/page.tsx#L5), [upload/page.tsx](src/app/upload/page.tsx#L5), [custom/page.tsx](src/app/custom/page.tsx#L5), and [create-mode/page.tsx](src/app/create-mode/page.tsx#L5).

Impact: most creation paths end on an empty screen for tablet users. Only the direct photobooth/minimalist/premade path can currently complete.

### TBL-002 — Video download opens an invisible modal and locks the page

When video output is available, `handleDownload` sets `isDownloadChoiceOpen` instead of downloading: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L413). The scroll-lock effect then disables page scrolling while that state is true: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L783).

The tablet return ends at line 1060 and never renders a UI for `isDownloadChoiceOpen`. The mobile version has the missing image/video chooser after its main section, but it was not copied into the tablet version: [download/mobile/page.tsx](src/components/download/mobile/page.tsx#L1061).

Corroborating signal: ESLint reports `handleDownloadVideo` as unused in the tablet component.

Impact: tapping Download after a video-enabled session appears to do nothing and leaves the page globally scroll-locked with no recovery control.

### TBL-003 — Reaching the email-send limit also locks the page with no visible modal

The component sets `isEmailLimitModalOpen(true)` after two sends or an HTTP 429: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L632). That state also activates the global scroll lock: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L783).

There is no tablet modal and no rendered action that sets the state back to false. Again, the corresponding mobile modal exists but was omitted from the tablet copy: [download/mobile/page.tsx](src/components/download/mobile/page.tsx#L1140).

Impact: a normal rate-limit response permanently freezes scrolling on the download screen until navigation or reload.

## High-severity findings

### TBL-004 — CSS-hidden mobile and tablet trees both mount and run effects

Routes render both variants and hide one with CSS, for example [photobooth/page.tsx](src/app/photobooth/page.tsx#L9) and [download/page.tsx](src/app/download/page.tsx#L9). `display: none` does not stop React mounting, effects, subscriptions, fetches, media work, or renders.

Concrete tablet consequences:

- `/photobooth` mounts two `CameraCapture` components. Each initializes camera permission and calls `getUserMedia`: [camera.tsx](src/components/ui/camera.tsx#L336). This can create competing streams, duplicate permission/device work, extra battery use, or camera failures.
- `/download` mounts both large client components, so both can render strips, allocate object URLs, run animations, and write global `html/body` overflow.
- Editor routes mount both editors, causing duplicated redirects, filter work, store subscriptions, and saved-strip loading.
- Breakpoint changes do not remount the newly visible UI with clean state; the previously hidden component has already been running independently.

Recommendation: choose one responsive component tree rather than mounting every variant, and share workflow logic instead of duplicating stateful pages.

### TBL-005 — Global navbar section links are dead outside the home page

`LargeNavbar` appears on tablet workflow routes. About/FAQs/Contacts always call `preventDefault()`, then try to scroll to an ID on the current document: [large-navbar.tsx](src/components/ui/large-navbar.tsx#L103). Those IDs only exist on `/`.

Impact: on `/options`, `/modes`, `/photobooth`, editors, `/download`, and `/qr`, all three section links do nothing. They should either navigate to `/#abouttab` etc. or only prevent default when already on `/`.

### TBL-006 — Tablet contact actions are functionally broken

- "Email Us" is a visual `ActionButton` div, not a button/link. Only the tiny email icon is wrapped in `<a href="">`, which reloads or resolves to the current page rather than opening email: [contacts/tablet/page.tsx](src/components/landing/tablet/contacts/page.tsx#L27).
- The visible social account names are not part of their links; only the 30px icons are clickable: [contacts/tablet/page.tsx](src/components/landing/tablet/contacts/page.tsx#L50).
- Instagram and TikTok both point to the Facebook URL in shared data: [data/page.tsx](src/components/landing/data/page.tsx#L124).

Impact: the main contact CTA is unusable, two social destinations are wrong, and all social hit areas are unnecessarily small.

### TBL-007 — The home page eagerly loads and animates large amounts of hidden content

The home route renders mobile, tablet, and desktop landing trees together: [app/page.tsx](src/app/page.tsx#L95). Across those trees there are 29 `priority` image usages (10 mobile, 8 tablet, 11 desktop). In this installed Next.js 16 version, `priority` is deprecated in favor of `preload`, and preload should be reserved for the actual LCP/above-fold asset.

The gallery is more expensive:

- `Marquee` duplicates 24 images into 48 `<img>` elements and marks every image `loading="eager"`: [marquee.tsx](src/components/ui/marquee.tsx#L10), [marquee.tsx](src/components/ui/marquee.tsx#L91).
- All three hidden/visible gallery instances run continuous `requestAnimationFrame` loops: [marquee.tsx](src/components/ui/marquee.tsx#L22).
- No visibility check pauses hidden marquees.

Impact: unnecessary initial network contention, decoding, compositor layers, CPU, memory, and battery usage on tablets.

### TBL-008 — Premade output rendering can fail silently and leave download disabled

The tablet download page calls `renderPremadeStrip(...).then(...)` without a `catch` or user-facing failure state: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L266). The Download, Email, and QR controls stay disabled until `downloadUrl` exists: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L908).

Impact: any image decode/canvas/render rejection produces an unhandled promise and a permanently disabled result screen with no explanation or retry.

### TBL-009 — Most pink primary buttons fail text/background contrast by color alone

White (`#FFFFFF`) on the common pink action background (`#F2AEBD`) is approximately **1.82:1**, far below the 4.5:1 normal-text target and 3:1 large-text target. Examples include Options, Modes, Retake, editors, and Download actions. A thin dark `-webkit-text-stroke` is being used to compensate, but the fill/background color pair itself is not accessible and the stroke is inconsistent (`0.3px` to `1px`) across sizes.

Grey informational text also fails for normal-sized text: `#8D8D8D` on white is about **3.32:1**, and `#8C8C8C` on white is about **3.36:1**. Examples: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L552), [modes/tablet/page.tsx](src/components/modes/tablet/page.tsx#L107), and [qr/tablet/page.tsx](src/components/qr/tablet/page.tsx#L59).

## Medium-severity findings

### TBL-010 — The 834px proportional scale creates undersized UI at the start of `md`

Almost every dimension is `calc(N / 834 * 100vw)`. At 768px, every nominal size is reduced to 92.1%; at 1023px it grows to 122.7%.

Examples at 768px:

- A nominal 12px QR paragraph becomes about 11.1px: [qr/tablet/page.tsx](src/components/qr/tablet/page.tsx#L64).
- A nominal 14px label becomes about 12.9px.
- A nominal 40px action becomes about 36.8px tall.
- A nominal 35px editor action becomes about 32.2px tall.

Impact: typography and controls are too small around 768px and vary by roughly one third across a single breakpoint. Use clamped/rem-based typography and minimum control sizes rather than scaling the entire interface linearly with viewport width.

### TBL-011 — Many interactive targets are below 44×44 CSS pixels

Representative examples:

- Editor Next/Retake and Download actions are nominally 40px high: [edit-minimalist/tablet/page.tsx](src/components/edit-minimalist/tablet/page.tsx#L418), [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L914).
- Download Edit/Replace controls are 35px high: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L1000).
- Retake-per-photo control is 28px high: [retake.tsx](src/components/ui/retake.tsx#L31).
- Mode radio choices and pagination choices are 35–36px high: [select-button.tsx](src/components/ui/select-button.tsx#L103), [pagination.tsx](src/components/ui/pagination.tsx#L145).
- Toggle switches are only 23px high: [toggle-switch.tsx](src/components/ui/toggle-switch.tsx#L11).

The proportional scaling makes all of these smaller still at 768px.

### TBL-012 — The visual button primitives are non-interactive `<div>` elements

`ActionButton` and `DefaultButton` both render divs: [action-button.tsx](src/components/ui/action-button.tsx#L22), [default-button.tsx](src/components/ui/default-button.tsx#L20). Every caller must remember to add a real button or link around them.

This has already caused defects:

- Navbar Login is only an `ActionButton` div and has no action: [large-navbar.tsx](src/components/ui/large-navbar.tsx#L124).
- Contact Email Us is non-interactive except for its icon.
- Back controls place a small text link inside a larger visual `DefaultButton`, so the visible full button is not necessarily the hit target: [modes/tablet/page.tsx](src/components/modes/tablet/page.tsx#L54).

Impact: inconsistent semantics, hit areas, keyboard behavior, disabled states, and a high chance of more inert-looking controls.

### TBL-013 — Selection controls are not programmatically labelled

`SelectButton` uses `role="radiogroup"`, but its visible title is a separate heading with no `aria-labelledby`: [select-button.tsx](src/components/ui/select-button.tsx#L67). `Pagination` has the same issue: [pagination.tsx](src/components/ui/pagination.tsx#L93).

The faux radio buttons also do not implement expected arrow-key/roving-tab behavior; every option stays in the tab order.

### TBL-014 — Switches and sliders have no accessible names

- `ToggleSwitchProps` declares a `label`, but the component does not destructure or use it, and the button has no `aria-label`/`aria-labelledby`: [toggle-switch.tsx](src/components/ui/toggle-switch.tsx#L3).
- The video and flash switches therefore announce only an unnamed switch despite nearby visual text: [modes/tablet/page.tsx](src/components/modes/tablet/page.tsx#L98), [flash-option.tsx](src/components/ui/flash-option.tsx#L13).
- Range inputs in color/brightness/number controls are visually labelled by headings but not associated with those labels; for example [color-slider.tsx](src/components/ui/color-slider.tsx#L56).

### TBL-015 — Accordions do not expose expanded state or relationships

The FAQ buttons have no `aria-expanded` and no `aria-controls`: [faq/tablet/page.tsx](src/components/landing/tablet/faq/page.tsx#L26). Shared editor `Customization` accordions have the same omission: [customization.tsx](src/components/ui/customization.tsx#L36).

Impact: screen-reader users cannot tell whether a section is open or what content the control affects.

### TBL-016 — The advanced color modal lacks dialog behavior and keyboard support

The color modal is a fixed div without `role="dialog"`, `aria-modal`, a labelled title, focus placement, focus trapping, Escape handling, or focus restoration: [color-wheel.tsx](src/components/ui/color-wheel.tsx#L234). The color wheel itself is pointer-only and is not focusable or keyboard operable: [color-wheel.tsx](src/components/ui/color-wheel.tsx#L274). The hex input also has no associated label.

Impact: keyboard and assistive-technology users can move behind the modal or cannot operate its main control.

### TBL-017 — Dynamic status, errors, and countdowns are not announced

Capture errors, countdown/progress, loading saved strips, download upload status, and send success/errors are ordinary text with no `aria-live`, `role="status"`, or `role="alert"`. Examples: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L553), [edit-uploaded/tablet/page.tsx](src/components/edit-uploaded/tablet/page.tsx#L655), and [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L990).

The capture button changes to a disabled-looking color but is not given `disabled` or `aria-busy`; click suppression exists only in the handler: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L614).

### TBL-018 — Email input lacks email semantics and a persistent label

The recipient field has no `type="email"`, `name`, label, `aria-label`, `autocomplete="email"`, or input mode: [download/tablet/page.tsx](src/components/download/tablet/page.tsx#L932). Its placeholder disappears on focus, leaving no visible prompt.

Impact: weaker tablet keyboard choice/autofill, no client-side format validation, and an unnamed field for assistive technology.

### TBL-019 — Paginated selections can hide or unexpectedly change the current value

`Pagination` always initializes `page` to 1 and does not derive/sync the page from `value`: [pagination.tsx](src/components/ui/pagination.tsx#L45). A restored filter on a later page is therefore selected in state but invisible in the control.

Conversely, moving between pages immediately calls `onChange(firstChoiceOnPage)`: [pagination.tsx](src/components/ui/pagination.tsx#L82). Merely browsing the next page changes and potentially re-renders the user's filter.

The previous/next icon-only buttons also have no accessible names: [pagination.tsx](src/components/ui/pagination.tsx#L166).

### TBL-020 — Flash/torch activates for the whole countdown rather than at capture

`triggerFlash()` runs immediately after setting the countdown: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L334). `stopFlash()` is not called until after photo and video capture: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L356).

Impact: the screen flash overlay—or physical rear-camera torch—can stay on for 3, 5, or 10 seconds, obscuring the preview, dazzling the subject, and consuming power. Flash should normally be timed close to shutter capture.

### TBL-021 — "Know More" looks interactive but has no behavior

The Photobooth page renders "Know More" beside a question icon as a plain div with no button, link, tooltip, or explanatory content: [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L581).

Impact: it presents a false affordance immediately above the Automatic/Manual setting where users are most likely to need help.

## Low-severity findings

### TBL-022 — Fixed viewport-proportional heights plus `overflow-hidden` are fragile

Landing sections, Options, Photobooth, FAQ, Contacts, and preview areas use fixed `vw`-derived heights and often `overflow-hidden`. Examples: [faq/tablet/page.tsx](src/components/landing/tablet/faq/page.tsx#L10), [options/tablet/page.tsx](src/components/options/tablet/page.tsx#L24), and [photobooth/tablet/page.tsx](src/components/photobooth/tablet/page.tsx#L471).

Impact: text zoom, font fallback, translation, longer validation messages, browser UI changes, or dynamic accordion content can clip rather than reflow. Several content blocks also hard-code line breaks, increasing this risk.

### TBL-023 — Motion has no reduced-motion or pause path

The hero forces a three-second curtain and scroll lock: [hero/tablet/page.tsx](src/components/landing/tablet/hero/page.tsx#L138). The gallery runs continuously and cannot be paused: [marquee.tsx](src/components/ui/marquee.tsx#L22). Neither checks `prefers-reduced-motion`.

Impact: unnecessary waiting and motion for users who request reduced motion, plus continued battery cost.

### TBL-024 — Responsive image usage has performance and maintenance warnings

- Many CSS-responsive `next/image` instances omit `sizes`, so the browser is not given the intended rendered width.
- Next.js 16 deprecates `priority`; tablet files still use it broadly, including below-the-fold images.
- ESLint flags raw `<img>` use in Edit Uploaded and QR: [edit-uploaded/tablet/page.tsx](src/components/edit-uploaded/tablet/page.tsx#L346), [qr/tablet/page.tsx](src/components/qr/tablet/page.tsx#L52). These particular sources may need raw images because they can be blob/data URLs, but the exception should be intentional and documented rather than left as warnings.

### TBL-025 — Duplicate IDs and document landmarks are emitted before CSS hiding

The home route emits three `<main id="home">` elements, one per responsive tree: [app/page.tsx](src/app/page.tsx#L100), [app/page.tsx](src/app/page.tsx#L138), [app/page.tsx](src/app/page.tsx#L176). CSS hides two, but IDs must still be unique in the document.

Impact: invalid markup and ambiguous fragment/DOM lookup behavior.

### TBL-026 — Tablet implementation is heavily duplicated and already drifting

The 1,060-line tablet Download component is a near copy of the 1,178-line mobile Download component with `/834` substitutions. The missing 118-line tail contains exactly the two modal implementations behind the release blockers. Similar duplicated page/store/effect logic exists across modes, photobooth, retake, and editors.

Other maintainability signals:

- Tablet QR exports a function named `MobileQrPage`: [qr/tablet/page.tsx](src/components/qr/tablet/page.tsx#L10).
- Tablet Retake's scroll-to-top effect has no dependency array and runs after every render: [retake/tablet/page.tsx](src/components/retake/tablet/page.tsx#L20).
- Hundreds of repeated `calc(N/834*100vw)` strings make sizing changes difficult to audit consistently.

Impact: fixes must be repeated across variants, and omissions are easy—as the two download blockers demonstrate.

### TBL-027 — Automated regression coverage is missing and tooling still has warnings

`package.json` has no test, component test, E2E, accessibility, or visual-regression script. The build passes, but:

- ESLint reports the unused tablet Download `X` import and `handleDownloadVideo` handler, plus raw `<img>` warnings.
- `next build` warns that Turbopack inferred `C:\Users\reyna` as the workspace root because multiple lockfiles exist, instead of selecting the project root unambiguously.

Impact: breakpoint-specific blank routes, omitted modal markup, and inert controls can reach the branch without an automated failure.

## Recommended remediation order

1. Restore the two tablet Download modals and add escape/focus/dialog behavior.
2. Decide whether tablet supports Upload, Custom, Use, Create Mode, and Replace flows. Add tablet implementations or remove/disable every CTA until those routes exist.
3. Stop mounting hidden mobile/desktop trees. Prioritize `/photobooth` first to eliminate duplicate camera streams, then `/download` and editors.
4. Fix `LargeNavbar` off-home navigation and all contact/login actions.
5. Replace div-based visual button primitives with semantic polymorphic buttons/links and establish 44px minimum hit targets.
6. Add accessible names, accordion state, live regions, and real dialog behavior.
7. Replace the all-`vw` scale system with layout constraints, `clamp()`, rem-based type, and minimum control sizes.
8. Reduce image preloads/eager gallery loading and pause hidden/offscreen/reduced-motion animation.
9. Consolidate mobile/tablet workflow logic into shared components so responsive differences are layout-only.
10. Add tablet E2E coverage at 768×1024, 834×1112, and 1023×768, including camera permission denial, automatic/manual capture, video download, email 429, QR, direct-route refresh, and rotation.

## Live verification still required

Because a browser surface was unavailable, these must be verified on real browsers/devices after the confirmed blockers are fixed:

- iPadOS Safari camera permission, front/rear switching, torch support, MediaRecorder format support, and file download behavior.
- Android tablet Chrome camera and download behavior.
- Portrait/landscape rotation while a session, modal, countdown, or editor is active.
- Soft-keyboard overlap and scrolling on the Download email field and color hex field.
- Visual clipping at 768px and 1023px, 200% zoom, larger OS text, and safe-area insets.
- QR readability from another device at both ends of the tablet breakpoint.
- Keyboard-only and screen-reader flow through navbar, editors, modal dialogs, and dynamic status updates.
