# Collaboration Campaign Management Guide

This guide covers:

1. Running multiple collaborations at the same time.
2. Ending collaboration `1` and launching a replacement.
3. Operating with no active collaborations.

## Important Rule: Do Not Reuse Campaign IDs

Treat each collaboration number as permanent:

```text
1 = MSCPH
2 = next partner
3 = another future partner
```

When collaboration `1` ends, leave it as collaboration `1`. Create collaboration `2` for the next
partner, even if the campaigns do not overlap.

Reusing `1` for a different partner can cause:

- An existing graceful-finish session for the old partner to load the new partner's strips.
- Old public asset URLs to return new artwork.
- Browser or CDN caches to display an earlier file when a filename is reused.
- Old render configuration containing campaign ID `1` to resolve to the wrong partner.

The campaign number is an identity, not an active-campaign slot.

## Asset Naming Convention

The filename format is:

```text
<collabId>C<designNumber><mode>
```

Mode suffixes:

```text
IG = IG story
3  = Standard 3
4  = Standard 4
```

Examples for collaboration `2`:

```text
2C1IG.png = collaboration 2, design 1, IG story
2C13.png  = collaboration 2, design 1, Standard 3
2C14.png  = collaboration 2, design 1, Standard 4

2C2IG.png = collaboration 2, design 2, IG story
2C23.png  = collaboration 2, design 2, Standard 3
2C24.png  = collaboration 2, design 2, Standard 4
```

The data factory validates this convention. A filename encoding the wrong campaign or mode causes
the production build to fail instead of silently registering the asset incorrectly.

## Scenario 1: Simultaneous Collaborations

Example: MSCPH is campaign `1`, and another campaign `2` runs during overlapping dates.

### Step 1: Choose the next unused ID

Check:

```text
src/data/collab-strips/campaigns/
public/collab/
```

If `1` exists, use `2`. Never choose an ID already assigned to another partner.

### Step 2: Create campaign `2` asset folders

Create:

```text
public/collab/2/
  ig/
    exports/
    previews/
  3strip/
    exports/
    previews/
  4strip/
    exports/
    previews/
```

Keep full-resolution transparent PNG overlays in the `exports` folders.

Example:

```text
public/collab/2/ig/exports/2C1IG.png
public/collab/2/3strip/exports/2C13.png
public/collab/2/4strip/exports/2C14.png
```

If the partner has a second design:

```text
public/collab/2/ig/exports/2C2IG.png
public/collab/2/3strip/exports/2C23.png
public/collab/2/4strip/exports/2C24.png
```

### Step 3: Add the collaboration button artwork

Place the partner's button image under:

```text
public/collab/ui/
```

Use a distinct filename:

```text
public/collab/ui/partner-2.svg
```

Do not overwrite `msc.svg`.

npm run ui:svg-to-webp public\collab\ui\cfbci.svg (RELATIVE PATH)

### Step 4: Generate previews

Run:

```powershell
npm run premade:previews
```

The script automatically discovers every numeric folder under `public/collab/`.

Confirm these files were created:

```text
public/collab/2/ig/previews/2C1IG.webp
public/collab/2/3strip/previews/2C13.webp
public/collab/2/4strip/previews/2C14.webp
```

Do not manually resize or rename generated previews.

### Step 5: Create the campaign data file

Create:

```text
src/data/collab-strips/campaigns/2.ts
```

Use `campaigns/1.ts` as the structural reference. Start with:

```ts
import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "2";

export const partner2Campaign: CollabCampaign = {
    id: collabId,
    name: "Snappy x Partner Name",
    buttonImageSrc: "/collab/ui/partner-2.svg",
    enabled: true,
    startsAt: "2026-09-01T09:00:00+08:00",
    endsAt: "2026-09-30T23:59:59+08:00",
    stripsByMode: {
        "IG story": [],
        "Standard 3": [],
        "Standard 4": [],
    },
};
```

Replace the example dates with the real Philippine start and end time.

### Step 6: Register every strip

Add one `makeCollabStrip(...)` entry for every export.

Example:

```ts
"Standard 4": [
    makeCollabStrip(
        collabId,
        "Standard 4",
        "4strip",
        "2C14",
        "Partner Design 1",
        1200,
        3600,
        [
            { x: 80, y: 122, width: 1040, height: 673 },
            { x: 80, y: 844, width: 1040, height: 673 },
            { x: 80, y: 1566, width: 1040, height: 673 },
            { x: 80, y: 2287, width: 1040, height: 673 },
        ],
    ),
],
```

The slot coordinates above are examples. Measure each partner design's actual transparent photo
openings in full-resolution export pixels.

For multiple designs in one mode, add multiple entries:

```ts
"Standard 4": [
    makeCollabStrip(/* 2C14 metadata */),
    makeCollabStrip(/* 2C24 metadata */),
],
```

The `/collab` strip picker will automatically show both designs for campaign `2`.

### Step 7: Add campaign `2` to the registry

Edit:

```text
src/data/collab-strips/index.ts
```

Import the campaign:

```ts
import { partner2Campaign } from "./campaigns/2";
```

Then add it to the registry:

```ts
export const COLLAB_CAMPAIGNS: CollabCampaign[] = [
    mscphCampaign,
    partner2Campaign,
];
```

### Step 8: Verify simultaneous isolation

Run:

```powershell
npx tsc --noEmit
npm run build
```

Then verify:

1. Both buttons appear only during their own configured dates.
2. Clicking campaign `1` shows only campaign `1` strips.
3. Clicking campaign `2` shows only campaign `2` strips.
4. Each mode shows only that campaign's matching mode assets.
5. Download and QR output use the same campaign selected from its button.

No options-page code changes are needed. Active campaign buttons are rendered from the registry.

## Scenario 2: Campaign `1` Ended and a New Campaign Starts

The recommended process is to archive campaign `1` in place and create campaign `2`.

### Step 1: Let campaign `1` expire

Keep its existing configuration:

```ts
enabled: true,
startsAt: "original start time",
endsAt: "original end time",
```

After `endsAt`, its button disappears automatically. Do not change `enabled` to `false` unless you
need an immediate manual shutdown.

### Step 2: Do not replace campaign `1` assets

Keep:

```text
public/collab/1/
src/data/collab-strips/campaigns/1.ts
```

This allows a valid session started before expiration to finish with the correct MSCPH strips.

### Step 3: Create the new partner as campaign `2`

Follow every step under **Scenario 1**, using:

```text
public/collab/2/
src/data/collab-strips/campaigns/2.ts
```

The campaigns do not need overlapping dates. Campaign `2` can begin after campaign `1` ends.

### Step 4: Register both campaigns

Keep both in `COLLAB_CAMPAIGNS`:

```ts
export const COLLAB_CAMPAIGNS: CollabCampaign[] = [
    mscphCampaign,
    partner2Campaign,
];
```

The expired campaign remains registered but does not receive a button.

### Step 5: Verify the transition

Check:

1. Campaign `1` is expired and its button is hidden.
2. Campaign `2` is active and its button is visible.
3. New users can only begin campaign `2`.
4. A campaign `1` session started before its deadline can still finish.
5. Campaign `2` never resolves files from `public/collab/1/`.

### If you absolutely must reuse ID `1`

This is not recommended. Only do it when:

1. Every old campaign `1` session has ended.
2. No saved state or output needs to resolve the old campaign metadata.
3. You accept that old public URLs may remain cached.

If reuse is unavoidable:

1. Set the old campaign to `enabled: false`.
2. Wait until all in-progress sessions have ended.
3. Use new asset filenames instead of overwriting `1C13`, `1C14`, and `1C1IG`.
4. Replace the campaign name, button image, dates, and strip entries.
5. Remove old strip entries only after old sessions can no longer exist.
6. Run the preview script.
7. Build and test every mode.

Even with these steps, a new unused campaign ID is safer and clearer.

## Scenario 3: There Are No Active Collaborations

You do not need to delete the collaboration system.

### Recommended option: disable or expire all campaigns

For an immediate manual shutdown, edit each campaign file:

```ts
enabled: false,
```

For a scheduled ending, keep `enabled: true` and set `endsAt` to the correct time.

When no campaign is active:

- No collaboration button is rendered on any options layout.
- Normal Take a Photo, Upload Images, and Custom Layout options remain unchanged.
- Directly opening `/collab` redirects to `/options` without valid flow state.
- The collaboration code remains ready for the next partner.
- Existing public assets remain deployed until deliberately removed.

This is the preferred temporary no-campaign state.

### Optional option: archive campaign data without deleting the system

After every graceful-finish session has ended:

1. Keep the old campaign file for historical reference, or move its contents to project
   documentation outside the runtime registry.
2. Remove its import from `src/data/collab-strips/index.ts`.
3. Remove it from `COLLAB_CAMPAIGNS`.
4. Leave the shared `/collab` page, Zustand state, UI components, and rendering integration intact.
5. Run TypeScript and the production build.

An empty registry is valid:

```ts
export const COLLAB_CAMPAIGNS: CollabCampaign[] = [];
```

### Optional option: remove old public assets

Only remove an old numbered asset folder after:

1. The campaign has expired or been disabled.
2. All graceful-finish sessions have ended.
3. The campaign has been removed from `COLLAB_CAMPAIGNS`.
4. No deployed code still references its assets.

Then remove only the intended numbered folder:

```text
public/collab/1/
```

Remove its button artwork from `public/collab/ui/` only if no other campaign uses that file.

Do not delete these reusable collaboration-system files:

```text
src/app/collab/
src/components/collab/
src/components/options/active-collab-buttons.tsx
src/components/ui/CollabButton.tsx
src/components/ui/collab-strip-picker.tsx
src/data/collab-strips/types.ts
src/data/collab-strips/make-collab-strip.ts
src/data/collab-strips/index.ts
src/lib/resolve-overlay-strip.ts
```

Deleting the reusable system would require rebuilding the complete flow for the next collaboration.

## Emergency Shutdown

To hide a campaign immediately, change:

```ts
enabled: true,
```

to:

```ts
enabled: false,
```

Then deploy the change.

This is different from normal expiration:

- Normal expiration allows a valid pre-expiration session to finish.
- `enabled: false` invalidates the campaign immediately, including an in-progress session when it
  next reaches the guarded collaboration page.

Use `enabled: false` for cancellation, incorrect assets, legal requests, or another urgent stop.

## Final Verification Checklist

After adding, changing, disabling, or removing a campaign:

```powershell
npm run premade:previews
npx tsc --noEmit
npm run build
```

Verify:

1. Expected campaign buttons appear on mobile, tablet, and desktop.
2. Expired, upcoming, and disabled campaign buttons do not appear.
3. Each button opens `/use` and does not expose its ID in the URL.
4. Photobooth and upload both reach `/collab`.
5. The collaboration editor has no Minimalist/Pre-made/Uploaded selector.
6. Each campaign displays only its own strips.
7. Each mode uses the correct strip family.
8. Filters, Replace/Retake, Download, QR, and video output work.
9. `/collab/<id>` returns `404`.
10. Direct `/collab` access without valid Zustand state returns the user to `/options`.
