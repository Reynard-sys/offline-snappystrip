# Privileged 4x6 Physical Printing Implementation Plan

## Status

Planning only. No application code, database migration, or printer integration has been implemented yet.

Product decisions and the initial print-operator accounts were confirmed on August 14, 2026. The plan is ready for implementation.

## Goal

Add a physical-printing feature to the download flow with these rules:

- Only authenticated accounts assigned the `print_operator` role can see and use it.
- Initially, exactly two Supabase users will receive that role.
- Standard 4 produces a portrait 4x6 print sheet containing two identical strips side by side.
- Standard 3 produces a portrait 4x6 print sheet containing two identical strips side by side and aligned to the bottom.
- IG Story never exposes the physical-printing feature.
- Clicking Print opens a separate tab so the original download tab remains available for QR generation and the other download actions.
- The separate tab shows the prepared 4x6 sheet and a clear Print CTA that opens the browser/operating-system print dialog for a real installed printer.

## Confirmed Implementation Inputs

### 1. Approved Supabase Auth user UUIDs

Yes: the stable identifier needed is each account's Supabase Auth user UUID, which is the `id`/`User UID` shown in:

`Supabase Dashboard -> Authentication -> Users -> select the user -> User UID`

- `66b4fbc1-abaa-401d-96de-f0d2a9d0f137`
- `15b64f3f-b6bc-4d2e-877c-85ab4ac447dd`

The values use the expected UUID format. No passwords, access tokens, refresh tokens, or Supabase service-role key are needed; the UUIDs are identifiers rather than credentials.

The UUIDs should be granted through a controlled SQL/admin operation after the schema migration, not hard-coded in client code. Prefer keeping the two production UUIDs out of the committed migration so development/staging environments can use their own operators.

### 2. Confirmed Standard 3 sizing

The current repository does not generate Standard 3 as 2x4:

- Standard 3 minimalist output: `600x1400`.
- Standard 3 premade output: `1200x2800`.
- At 300 pixels per inch, both ratios are 2x4.67, not 2x4.

Confirmed behavior: preserve the full `1200x2800` artwork ratio without distortion or cropping. Normalize each copy to `600x1400`, put the copies at `(0, 400)` and `(600, 400)` on the `1200x1800` sheet, and therefore bottom-align them. This yields two physical 2x4.67 strips with 1.33 inches of blank space above them.

The following exact-2x4 alternatives were considered and are out of scope for this version:

1. Redesign all Standard 3 outputs/templates to `1200x2400` (best quality, largest scope).
2. Crop the current artwork to the 2x4 ratio (content may be lost).
3. Fit the entire current artwork into a 2x4 box at about 1.71x4, leaving horizontal space (no crop, but no longer 2 inches wide).

Do not stretch `600x1400` into `600x1200`; that would visibly distort faces and artwork.

### 3. Confirmed printer connection mode

The first version will use browser printing.

- The Print CTA calls `window.print()` in the new tab.
- The browser opens the operating system's printer dialog.
- The operator selects an installed printer configured with 4x6 portrait paper, borderless mode if supported, 100% scale, and no headers/footers.
- This works with a real USB, network, or Wi-Fi printer already installed on the device and requires no printer vendor credentials.

A normal website cannot silently select a printer and print without a dialog because browsers intentionally prevent that. If the requirement is unattended or true one-click kiosk printing, provide the following so a second integration can be designed:

- Printer manufacturer and exact model.
- USB, LAN, or Wi-Fi connection type.
- Host operating system.
- Browser/kiosk environment.
- Whether installing a local bridge such as QZ Tray, using a print service such as PrintNode, or running Chrome kiosk-printing mode is acceptable.

## Current Repository Findings

- The app uses Next.js App Router 16.2.12 and Supabase Auth.
- Server-side identity is already available through `getCurrentUser()` in `src/lib/supabase/server.ts`.
- The download page is a Server Component shell that mounts separate mobile, tablet, and desktop client implementations.
- Each download client already owns the final still-image `Blob` as `downloadBlob`. That is the correct input for print-sheet composition; the strip should not be rendered a second time from UI screenshots.
- QR generation is already initiated independently from the download page.
- Zustand state is memory-only. A newly opened tab cannot rely on the existing session store and needs an explicit cross-tab handoff.
- Current render sizes are:

| Mode | Minimalist/custom renderer | Premade renderer | Physical-print eligibility |
| --- | ---: | ---: | --- |
| IG Story | 1080x1920 | 2160x3840 | No |
| Standard 3 | 600x1400 | 1200x2800 | Yes, preserve ratio and bottom-align |
| Standard 4 | 600x1800 | 1200x3600 | Yes |

## Proposed RBAC Design

### Database model

Add a Supabase migration that creates:

- An `app_role` enum with the initial value `print_operator`.
- A `user_roles` table with:
  - `user_id uuid` referencing `auth.users(id)` with cascade deletion.
  - `role app_role`.
  - `created_at timestamptz`.
  - A composite primary key on `(user_id, role)`.
- Row Level Security on `user_roles` with no client CRUD policies. Authenticated users must not be able to grant roles to themselves or list other users' roles.
- A narrowly scoped `has_app_role(requested_role app_role)` database function that only returns whether `auth.uid()` has that role.
  - Mark it stable and security-definer.
  - Set a safe, explicit search path.
  - Revoke public execution.
  - Grant execution only to the Supabase `authenticated` role and the service role as needed.

This is RBAC: users receive roles, and `print_operator` is the role allowed to use physical printing. Both approved users receive the same role. Revocation is a single `delete` from `user_roles` and takes effect on the next request/refresh.

### Role provisioning

After deploying the migration, run an admin-only SQL statement in the Supabase SQL Editor to insert the two supplied UUIDs with `print_operator`. Use an idempotent insert so rerunning the grant does not fail.

Do not grant by email in application code. Emails can change and have case/normalization concerns; `auth.users.id` is the stable principal already used by the repository's ownership checks.

### Application authorization

Create a server-only authorization helper that:

1. Calls the existing `getCurrentUser()`.
2. Returns false when there is no valid authenticated user.
3. Calls `has_app_role('print_operator')` using the current user's Supabase server client.
4. Fails closed if the role query errors.

Use the helper in both places below:

- `/download`: compute `canUsePhysicalPrint` once in the Server Component and pass only that boolean to the three responsive download clients. The Print button is rendered only when it is true and the selected mode is Standard 3 or Standard 4. The existing login flow calls `router.refresh()`, so a successful in-place login refreshes this server-derived permission.
- `/print/[jobId]`: check the role again in the route's Server Component. An unauthenticated or unauthorized direct visit must not render the print client. UI hiding on `/download` is not the security boundary.

The role table and service-role credentials must never be sent to the browser.

## Print-Sheet Composition

### Canonical sheet

- Orientation: portrait.
- Physical page: 4 inches wide by 6 inches high.
- Raster dimensions: `1200x1800` pixels (300 pixels per inch).
- Background: white.
- Copies: two identical still-image strips.
- Output format: PNG for the local print job to avoid another lossy JPEG encode.
- Printed output only; video output is not used for physical printing.

### Placement math

| Mode | Normalized copy size | Left copy | Right copy | Result |
| --- | ---: | ---: | ---: | --- |
| Standard 4 | 600x1800 | `x=0, y=0` | `x=600, y=0` | Two exact 2x6 copies filling 4x6 |
| Standard 3, confirmed | 600x1400 | `x=0, y=400` | `x=600, y=400` | Two full copies, side by side and bottom-aligned |
| IG Story | N/A | N/A | N/A | Print action unavailable |

The compositor should decode the existing `downloadBlob`, draw it twice to an off-screen canvas using the destination rectangles above, and export the sheet as a Blob. It should validate the selected mode and fail rather than fall back to IG or an unknown layout.

No gutter, crop marks, or center cut line are included unless separately requested. Standard 4 meets exactly at the 2-inch centerline.

## Separate-Tab Workflow

Use a local, same-origin print-job handoff rather than uploading another copy to Supabase/R2:

1. The authorized operator clicks Print on `/download`.
2. In that direct click event, create a cryptographically random `jobId` and synchronously open `/print/[jobId]` in a new tab. Opening first prevents popup blockers from rejecting a tab opened after asynchronous canvas work.
3. The new tab passes the server-side role check and displays a `Preparing your 4x6 print...` state.
4. The original tab composes the `1200x1800` sheet from its existing image Blob.
5. Store the print job in IndexedDB under `jobId`, including the PNG Blob, strip mode, dimensions, and creation/expiry times.
6. The print tab reads that job. A short bounded poll handles the race where the tab loads before composition finishes.
7. Once ready, the print tab shows the 4x6 preview and enables the Print CTA.
8. The original `/download` tab stays usable, so the operator can create/show the QR while the print tab is open or its print dialog is active.

IndexedDB is preferred over Zustand, `sessionStorage`, URL data, or base64:

- Zustand is not shared between tabs in the current app.
- Browser storage avoids a second upload and avoids creating a public print asset.
- A Blob can exceed practical URL or web-storage string limits.
- The new tab can reload during the short job lifetime.

Delete expired jobs whenever the store is opened or a new job is created. A 30-minute local expiry is sufficient for reload/reprint while limiting retained device data. The print page should also offer a Close Tab action.

## Print Page and Printer Behavior

Create a dedicated `/print/[jobId]` page with:

- Preparing, ready, missing/expired, and error states.
- A responsive on-screen preview of the complete sheet.
- A primary Print 4x6 CTA.
- A secondary Close Tab CTA.
- Short setup guidance: select 4x6 portrait paper, use 100%/actual size, disable headers/footers, and select borderless printing when the printer supports it.

The Print CTA calls `window.print()` only after the image is decoded and ready. Print-specific CSS should include:

- `@page { size: 4in 6in; margin: 0; }`.
- A print-only document and image size of exactly `4in x 6in`.
- No navigation, CTAs, status text, or screen background in print media.
- Exact color adjustment where supported.
- One image and one printed page only.

CSS expresses the intended physical size, while the selected printer driver controls printable margins and borderless overscan. The deployment must be tested with the actual printer; browser preview alone cannot prove physical measurements or edge cropping.

## Download-Page UX

- Place Print immediately after the existing Download action so it is easy for an operator to find.
- Use a printer icon and the label `Print 4x6`.
- Render it only when `canUsePhysicalPrint` is true and `selectedMode` is Standard 3 or Standard 4.
- Disable it until `downloadBlob` is ready and while that button is preparing a print job.
- Keep Download, Email, Scan QR, Edit, and photo-change behavior unchanged.
- Show a recoverable inline error if composition fails, browser storage is unavailable, or the new tab is blocked.
- Never show a disabled Print button for IG Story; omit it entirely.

## Expected File Changes

| File or area | Planned responsibility |
| --- | --- |
| `supabase/migrations/005_physical_print_rbac.sql` | Add role enum/table, RLS posture, and safe role-check function |
| `src/lib/backend/physical-print-access.ts` | Server-only current-user role check |
| `src/app/download/page.tsx` | Resolve permission once and pass it into responsive clients |
| `src/components/download/mobile/page.tsx` | Conditionally render/trigger the mobile Print action |
| `src/components/download/tablet/page.tsx` | Conditionally render/trigger the tablet Print action |
| `src/components/download/desktop/page.tsx` | Conditionally render/trigger the desktop Print action |
| `src/lib/physical-print/layout.ts` | Pure mode-to-sheet placement rules and validation |
| `src/lib/physical-print/compose-sheet.ts` | Canvas/Blob composition of the two-copy 4x6 raster |
| `src/lib/physical-print/job-store.ts` | IndexedDB save/read/delete/expiry handling |
| `src/app/print/[jobId]/page.tsx` | Server authorization and Next.js 16 async route-param handling |
| `src/components/physical-print/print-job-page.tsx` | Client job loading, preview, errors, Print, and Close Tab CTAs |
| A print-page CSS module/global print rules | Exact 4x6 `@page` and print-media layout |

The shared compositor and job store prevent the three responsive download components from developing different print behavior. A broad refactor of the existing duplicated download flows is not required for this feature.

## Implementation Phases

### Phase 1: RBAC foundation

1. Add and review the migration.
2. Add the server-only role helper.
3. Grant `print_operator` to the two supplied Auth UUIDs through the production admin path.
4. Verify an approved user returns true, an ordinary logged-in user returns false, and an anonymous user returns false.

### Phase 2: Deterministic print composition

1. Add centralized page/copy dimensions and placement rules.
2. Compose two copies from the existing image Blob.
3. Export a `1200x1800` PNG.
4. Confirm Standard 4 fills the page exactly.
5. Verify Standard 3 preserves its ratio and is bottom-aligned at `y=400`.
6. Reject IG Story and unknown modes.

### Phase 3: Cross-tab print job

1. Add the expiring IndexedDB store.
2. Open the job route synchronously from the user click.
3. Save the composed Blob and metadata.
4. Implement bounded preparation polling and missing/expired handling in the print tab.
5. Verify the original tab remains interactive and can launch QR generation.

### Phase 4: Print UI and physical printer QA

1. Build the screen preview and CTAs.
2. Add exact print-media CSS.
3. Verify browser print preview reports one 4x6 portrait page.
4. Print on the target hardware and measure the page/copies with a ruler.
5. Check borderless overscan, center cut position, color, and edge clipping.
6. Record the working driver settings for booth operators.

## Error and Edge Cases

- Not logged in: no Print button; direct print route is rejected.
- Logged in without role: no Print button; direct print route is rejected.
- Role revoked: access disappears on refresh, and the print route independently denies new loads.
- IG Story: no Print button even for a print operator.
- Final image still rendering: Print remains disabled.
- Popup blocked: preserve the current download page and tell the user to allow popups and retry.
- IndexedDB unavailable/full: show an error and do not open a blank print dialog.
- Job not found or expired: show a return-to-download message; do not print a blank page.
- Image decode/composition failure: show a retryable failure in the source tab.
- Operator closes the original tab after handoff: the print job still works until local expiry.
- Print dialog cancelled: retain the prepared job so the operator can press Print again.
- Multiple clicks: each click gets a different job ID; disable the initiating button during composition to avoid accidental duplicates.

## Security and Privacy Checks

- Authorization derives from the verified Supabase session and database role, never a client-provided UUID, email, query flag, or local-storage value.
- Both `/download` UI eligibility and `/print/[jobId]` route entry are checked.
- The role table has RLS enabled and no self-service grant policy.
- The role-check function reveals only a boolean for the current user.
- The service-role key remains server-only.
- Print job IDs are random and validated.
- Print images stay in the browser's same-origin IndexedDB and expire locally; no additional public URL is created.
- The print page must not accept arbitrary external image URLs, preventing it from becoming an authenticated URL-printing surface.

## Verification Checklist

### Authorization

- [ ] Approved UUID 1 sees Print for Standard 3 and Standard 4.
- [ ] Approved UUID 2 sees Print for Standard 3 and Standard 4.
- [ ] A logged-in account without the role does not see Print.
- [ ] An anonymous visitor does not see Print.
- [ ] Unauthorized direct navigation to `/print/[jobId]` is rejected.
- [ ] Removing a role removes access after refresh.

### Composition

- [ ] Output is exactly `1200x1800`.
- [ ] Standard 4 has two `600x1800` copies at x=0 and x=600.
- [ ] Standard 3 copies are `600x1400`, preserve the current ratio, and are bottom-aligned at `y=400`.
- [ ] Both minimalist/custom and premade render sizes normalize correctly.
- [ ] No copy is stretched, unexpectedly cropped, mirrored, or blurred.
- [ ] IG Story cannot create a print job.

### Workflow

- [ ] Clicking Print opens a separate same-origin tab from the direct user gesture.
- [ ] The print tab handles loading before the Blob is ready.
- [ ] The original tab can still generate and display the QR.
- [ ] Reloading the print tab works before job expiry.
- [ ] Missing and expired job pages never invoke printing.

### Physical output

- [ ] The browser shows one portrait 4x6 page.
- [ ] The physical sheet measures 4x6 inches.
- [ ] Standard 4 copies each measure 2x6 inches before any printer overscan.
- [ ] The center seam/cut is exactly at 2 inches.
- [ ] Standard 3 copies physically measure about 2x4.67 inches and sit flush with the bottom edge.
- [ ] There are no browser headers, footers, extra margins, or second pages.
- [ ] The target printer's borderless/overscan behavior has been checked with a real test print.

### Regression

- [ ] Existing image download still works.
- [ ] Existing video download still works.
- [ ] Email sending still works.
- [ ] QR generation and QR navigation still work.
- [ ] Mobile, tablet, and desktop download layouts remain intact for users without the role.
- [ ] `npm run lint`, TypeScript checking, and `npm run build` pass.

## Acceptance Criteria

The feature is complete when the two approved Supabase users—and only those users—can open a separate print tab from a Standard 3 or Standard 4 download, preview one correctly composed `1200x1800` sheet, invoke the system print dialog, and produce a measured 4x6 physical print on the target printer while the original tab remains available for QR generation. IG Story must never expose the action, and unauthorized users must fail both the UI check and direct-route check.
