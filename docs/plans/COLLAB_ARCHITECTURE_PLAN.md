# Collaboration Strip Architecture Plan

## Status

Planning only. No collaboration routing, state, page, or strip data is implemented by this document.

## Architecture Verdict

The proposed numbered collaboration folders are a good asset-management convention, and the
collaboration strip data should follow the existing premade-strip model.

The collaboration ID must also be carried explicitly through the entire user flow in the existing
Zustand session store. It must not appear in the URL, and the app must never infer a campaign from
the first folder, the latest folder, or a global "active campaign." That stored ID is what
guarantees that a user who enters collaboration `1` cannot accidentally see collaboration `2`.

Recommended route:

```text
/options
  -> collaboration button for campaign 1
  -> /use
  -> /modes or /upload-modes
  -> /photobooth or /upload
  -> /collab
  -> /final
  -> /download
```

The collaboration button writes the selected campaign ID into Zustand before opening `/use`.
The existing shared routes preserve that in-memory session state until photobooth or upload
completion sends the user to `/collab`.

This deliberately follows the same session behavior as the current photo flow: refreshing the page
or opening `/collab` in a new tab does not recreate the session. Without a valid collaboration
selection and photos in Zustand, `/collab` redirects to `/options`.

## Important Public-Asset Limitation

Files under `public/collab/` are publicly addressable. Time limits can hide a campaign button and
prevent the app from opening an inactive campaign, but they cannot make a known asset URL private.

For the current requirement, this plan treats time limits as application availability:

- Before `startsAt`, the button is hidden and the campaign cannot start.
- From `startsAt` through `endsAt`, the campaign can be used.
- After `endsAt`, new entries are blocked and the button is hidden.
- A user who started while the campaign was active may gracefully finish that session after
  `endsAt`.
- The timer applies only to collaboration assets and flows managed under `public/collab/`.
- Customize-created strips, normal saved collection items, and unrelated editor flows are not
  expired or removed by the collaboration timer.

If expired exports must become inaccessible even by direct URL, full-resolution exports must move
out of `public/` and be served through an authorized or signed backend endpoint. That is a separate
security requirement.

## Core Design Decisions

### 1. Use stable string IDs

Keep folder names numeric if that is easiest to manage, but treat IDs as strings in code:

```ts
type CollabId = "1" | "2";
```

Do not use array indexes as campaign identity. A campaign ID must never change when another campaign
is added or removed.

### 2. Use one guarded collaboration route

Create:

```text
src/app/collab/page.tsx
```

The page reads `activeCollabId` from the Zustand store and validates it against the collaboration
registry. A direct visit without campaign state, an unknown ID, a disabled campaign, or an expired
campaign without a valid pre-expiration start must redirect to `/options`. It must never fall back
to another campaign.

### 3. Keep campaign metadata separate from strip geometry

Campaign metadata controls availability and presentation. Strip files contain only design geometry
and asset references.

Suggested structure:

```text
src/data/collab-strips/
  types.ts
  make-collab-strip.ts
  index.ts
  campaigns/
    1/
      index.ts
      ig.ts
      standard-3.ts
      standard-4.ts
    2/
      index.ts
      ig.ts
      standard-3.ts
      standard-4.ts
```

Suggested campaign model:

```ts
type CollabCampaign = {
  id: string;
  name: string;
  buttonImageSrc: string;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
  stripsByMode: Record<StripMode, CollabStrip[]>;
};
```

Suggested strip model:

```ts
type CollabStrip = PremadeStrip & {
  collabId: string;
};
```

The reusable visual/rendering shape can remain compatible with `PremadeStrip`, but campaign lookup
must require both `collabId` and `stripId`.

### 4. Use fail-closed lookup helpers

The data layer should expose explicit helpers:

```ts
findCollabCampaign(collabId)
getCollabStatus(collabId, now)
getCollabStripsByMode(collabId, mode)
findCollabStrip(collabId, mode, stripId)
```

Rules:

- Never search all campaigns for a matching strip ID.
- Never return another campaign's first strip as a fallback.
- A missing strip may fall back only to the first strip in the same campaign and same mode.
- A missing campaign or unavailable mode returns `null` or triggers `notFound()`.
- Strip IDs should still be globally descriptive, for example `collab-1-ig-mscph-a`.

## Asset Structure

Mirror the premade preview/export split inside each numbered campaign:

```text
public/collab/
  ui/
    msc.svg
  1/
    3strip/
      previews/
      exports/
    4strip/
      previews/
      exports/
    ig/
      previews/
      exports/
  2/
    3strip/
      previews/
      exports/
    4strip/
      previews/
      exports/
    ig/
      previews/
      exports/
```

Asset paths must be generated from the validated campaign ID:

```text
/collab/1/3strip/previews/<asset>.webp
/collab/1/3strip/exports/<asset>.png
```

`buttonImageSrc` is separate from the strip assets and may continue to use
`/collab/ui/msc.svg`.

As with premade strips:

- Use WebP previews for visible UI.
- Use full-resolution PNG exports for final canvas rendering.
- Store slot coordinates in export pixels.
- Keep per-design slot geometry; do not assume all designs in one mode share cutouts.

## Campaign Flow State

Add collaboration state and actions to the existing photobooth Zustand store:

```ts
activeCollabId: string | null;
collabStartedAt: number | null;
startCollabFlow: (collabId: string) => void;
clearCollabFlow: () => void;
```

The stored ID is navigation context, not campaign data. Every consumer must resolve the ID through
the typed campaign registry and recheck campaign availability.

Flow lifecycle:

1. Clicking campaign `1` validates that campaign `1` is active.
2. It clears unrelated editor flows, calls `startCollabFlow("1")`, and opens `/use`.
3. `/use` displays the existing Take a Photo and Upload Images choices.
4. Mode selection stores the chosen strip mode in the existing Zustand session.
5. Photobooth/upload completion checks for an active collaboration flow.
6. If present, completion routes to `/collab`; otherwise the normal intended editor route is used.
7. `/collab` resolves only the campaign identified by `activeCollabId`.
8. Leaving for a normal new flow or returning home clears the collaboration flow.
9. Completing or abandoning the final/download flow clears it at the established session boundary.

Do not copy campaign definitions or strip arrays into Zustand. Keep only the stable campaign ID and
flow timestamp there.

`collabStartedAt` must record a successful button click that occurred during the campaign window.
After `endsAt`, only that already-started flow may continue. A direct visit, stale state without a
valid start time, or any attempt to begin a new collaboration must be rejected.

## Collaboration Page Behavior

The collaboration page is a dedicated editor destination, not a filtered version of the ordinary
premade page.

For the selected mode, it should:

- Resolve exactly one campaign from `activeCollabId`.
- Load only `campaign.stripsByMode[selectedMode]`.
- Show only that campaign's strip design picker, if it has multiple designs for the mode.
- Show the existing filter controls if filters remain part of the desired experience.
- Reuse the premade strip preview and canvas renderer through campaign-scoped data.
- Exclude Minimalist, Pre-made, and Uploaded editor mode switching.
- Exclude every strip belonging to normal premade data or another campaign.
- Redirect safely when the photo count is incomplete or mode is invalid.
- Redirect to `/options` when campaign state is missing or invalid, or when an expired campaign
  lacks a valid pre-expiration start.

The page should have responsive components following the existing mobile/tablet/desktop page
pattern:

```text
src/components/collab/mobile/page.tsx
src/components/collab/tablet/page.tsx
src/components/collab/desktop/page.tsx
```

Shared campaign picker/preview logic should remain in reusable UI components where practical.

## Session Store Changes

Add a distinct collaboration editor configuration:

```ts
type StripEditorMode =
  | "minimalist"
  | "premade"
  | "uploaded"
  | "custom"
  | "collab";

type CollabStripConfig = {
  collabId: string;
  stripId: string;
  mode: StripMode;
};
```

Add `activeCollabId`, its flow actions, and `collabStrip: CollabStripConfig | null` to the store.

When the collaboration page advances:

```ts
setFinalStripConfig({
  editorMode: "collab",
  collabStrip: {
    collabId,
    stripId,
    mode,
  },
  premadeStrip: null,
  customStrip: null,
  // existing filter and neutral color fields
});
```

Keeping `collab` distinct from `premade` prevents later download, QR, edit, or save screens from
resolving a collaboration strip through the public premade registry.

Every existing `setFinalStripConfig` call must be updated to set `collabStrip: null` when selecting
a non-collaboration editor.

## Rendering and Downstream Pages

The collaboration strip can reuse the existing preview and rendering mechanics because its geometry
matches `PremadeStrip`. Resolution must happen through the campaign-scoped lookup first.

Update all places that currently branch only on `editorMode === "premade"`:

- final page
- download page
- QR page
- image renderer
- video renderer
- edit/back-route mapping
- output signatures and cache keys
- save/restore handling, if collaboration outputs are allowed in collections

The output signature must include `collabId`, `stripId`, and mode so campaign outputs cannot reuse
another campaign's cached render or QR state.

Recommended shared terminology during implementation:

```ts
type OverlayStrip = PremadeStrip;
```

`PremadeStripPreview` and `renderPremadeStrip` may later be renamed to generic overlay/template
names, but that rename is optional. Avoid a broad rename unless it clearly reduces duplication.

## Time-Limited Campaign Rules

Use ISO 8601 timestamps with explicit offsets or `Z`, for example:

```ts
startsAt: "2026-07-28T00:00:00+08:00",
endsAt: "2026-08-31T23:59:59+08:00",
```

Define boundary behavior once:

```text
new session allowed when enabled && now >= startsAt && now <= endsAt
existing session allowed when it has a valid collabStartedAt inside that campaign window
```

Use a single `getCollabStatus()` helper for button visibility and route checks so the options page
and collaboration page cannot disagree.

Client time is sufficient only for UI scheduling. If campaign timing must resist clock changes or
tampering, read authoritative time through a route handler. Zustand-only campaign identity is
client state, so this guard controls the app experience rather than providing asset authorization.

The options page must calculate active campaigns when it renders. To make a button disappear while
the user leaves the options page open across `endsAt`, schedule a state update for the nearest
campaign boundary or check availability on a small interval. On the next render, reload, or visit,
the campaign is also re-evaluated immediately.

### What happens to expired assets

Expiration does not delete or modify files:

- `public/collab/1/...` remains in the repository and deployed site.
- The expired campaign button is no longer rendered.
- `/collab` rejects new or invalid campaign state and returns the user to `/options`.
- A valid session started before expiration may continue through preview, export, and download.
- After that started flow ends, the normal app no longer selects, previews, or exports the expired
  collaboration strips.
- The files can remain archived for reporting, reactivation, or future reuse.
- Customize-created strips and existing normal collection items remain available because their
  lifecycle is independent of `public/collab/`.

Because these are public static files, a person who already knows an exact asset URL can still open
it directly. Removing that direct access requires deleting the files and redeploying, while allowing
for CDN caches, or moving protected exports to private storage. Automatic deletion should not be
part of the campaign timer.

## Options Page and CollabButton

Render buttons from active campaign data rather than hardcoding campaign `1` into the component.

`CollabButton` should remain a presentation component. It should receive an image and normal button
semantics; campaign lookup and navigation belong in the options page or a campaign-button wrapper.

Recommended component contract:

```ts
type CollabButtonProps = {
  image: string | StaticImageData;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
};
```

It should render a real `<button>` or be safely composed inside a Next.js `<Link>`, with an
accessible label. The existing Take a Photo button remains unchanged.

All three options layouts must render active collaboration buttons consistently:

- mobile
- tablet
- desktop

If simultaneous campaigns are active, render one button per active campaign. Each button starts a
flow with its own exact campaign ID.

## Back Navigation

Back routes must preserve collaboration context:

- `/use` Back returns to `/options` and clears the campaign only when leaving the flow.
- `/modes` and `/upload-modes` Back return to `/use` with Zustand state intact.
- `/photobooth` and `/upload` continue to use their existing back behavior.
- `/collab` Replace/Retake returns to the correct upload or photobooth route without losing ID `1`.
- A normal `/options -> Take a Photo` flow must clear stale collaboration state.

The existing back-route allowlists will need collaboration-aware values or a typed helper; do not
accept arbitrary stored URLs.

## Management Workflow

To add collaboration `2`:

1. Create `public/collab/2/{ig,3strip,4strip}/{previews,exports}`.
2. Add the full-resolution overlays.
3. Generate WebP previews.
4. Add `src/data/collab-strips/campaigns/2/` strip metadata and slot coordinates.
5. Register campaign `2` in the collaboration index with its dates, name, and button image.
6. Run type checking, linting, build verification, and flow tests.

Add a collaboration preview-generation script or extend the existing premade script with a safe
campaign argument:

```text
npm run collab:previews -- --collab 1
```

The script should validate that the requested ID exists and write only inside that campaign folder.

## Implementation Phases

### Phase 1: Data and validation

- Add collaboration types, campaign registry, strip factory, and scoped lookup helpers.
- Register MSCPH as campaign `1`.
- Define availability rules and timestamps.
- Add the final asset folder structure and preview generation.
- Unit test lookup isolation and date boundaries.

### Phase 2: Flow identity

- Start the flow from each responsive options page.
- Make `/use`, modes, upload modes, photobooth, and upload preserve the campaign ID.
- Clear stale collaboration state when starting any normal editor flow.

### Phase 3: Collaboration editor

- Add guarded `/collab`.
- Add responsive collaboration page components.
- Display only the selected campaign's strips for the selected mode.
- Reuse preview, photo transform, filters, and export renderer.
- Add invalid, incomplete, expired-without-valid-start, and mismatched-session guards.

### Phase 4: Final output integration

- Add `editorMode: "collab"` and `collabStrip` to the session store.
- Update final, download, QR, image, and video paths.
- Include collaboration identity in render signatures.
- Keep collaboration templates out of the reusable Customize collection while preserving existing
  Customize-created collection items.

### Phase 5: QA

- Verify all modes for photo and upload flows at mobile, tablet, and desktop widths.
- Verify simultaneous campaign isolation.
- Verify start/end boundaries, graceful completion, and rejection of invalid sessions.
- Verify preview quality and full-resolution exports.
- Verify normal Take a Photo, premade, minimalist, uploaded, and custom flows are unchanged.

## Acceptance Criteria

- The existing Take a Photo button is still present and behaves as before.
- Each active collaboration has its own image-backed button on all three responsive layouts.
- Clicking campaign `1` always records and carries ID `1`.
- The collaboration ID is never included in the URL.
- Campaign `1` never displays or exports a strip from campaign `2`.
- Directly visiting `/collab` without a valid button-started Zustand session redirects to `/options`.
- Unknown, disabled, early, and expired campaigns do not fall back to any other campaign.
- A campaign session started before `endsAt` can finish after `endsAt`.
- No new campaign session can begin after `endsAt`.
- The collaboration page shows only collaboration strips for the selected capture mode.
- Minimalist, standard premade, and uploaded strip editors are absent from the collaboration page.
- Both photobooth and image-upload flows reach the correct collaboration page.
- Back, Replace, Retake, Final, Download, QR, and video flows preserve the same collaboration.
- Preview UI uses WebP assets and downloaded output uses full-resolution PNG assets.
- Multiple active campaigns can coexist without changing existing campaign IDs or imports.
- Starting a normal flow clears stale collaboration context.
- Collaboration expiration does not expire Customize-created strips or normal collection items.
- Type checking and production build pass.

## Confirmed Product Rules

- Existing filters are available on collaboration strips.
- Collaboration works like the premade flow but has a campaign-only editor page.
- The campaign ID is held in Zustand and is not exposed in the URL.
- The timer controls only collaboration assets and new collaboration entry.
- Customize-created strips and normal account collection behavior remain available.
- Collaboration templates are not added to the reusable Customize collection.
- A session started during the active window may gracefully finish after `endsAt`.

## Remaining Configuration

- Set the exact `startsAt` and `endsAt` timestamps and timezone for MSCPH before enabling campaign
  `1`.
