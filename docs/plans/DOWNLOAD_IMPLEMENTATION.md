# Download Page Implementation Plan

## Goal

Build the download page around the actual final photo strip, including the user's edit configuration:

- photo shapes per slot
- strip color
- border color
- border thickness
- selected filter / filtered photos
- selected layout mode and number of shots

The download page should show a printing sequence where the machine is visible before and during the curtain animation, then the final strip prints downward from behind `machine-top.svg`. The action buttons should only appear after printing finishes.

## Current State

- `src/components/edit-minimalist/mobile/page.tsx` owns key final-strip configuration in local React state:
  - `slotShapes`
  - `selectedStripColor`
  - `selectedBorderColor`
  - `borderThickness`
  - `selectedFilter` from the store
- `src/components/ui/minimalistEditor.tsx` already renders the strip from:
  - `filteredPhotos`
  - `numberOfShots`
  - `selectedMode`
  - props for strip color, border color, border thickness, and slot shapes
- `src/stores/photobooth-session-store.tsx` currently stores photo data and selected filter, but not the full final strip configuration.
- `src/components/download/mobile/page.tsx` currently renders the curtain, `machine.svg`, `machine-top.svg`, and buttons, but it does not render the final strip.

## Data Model

Add a final strip configuration snapshot to `PhotoboothSessionStore`.

Suggested types:

```ts
type StripEditorMode = "minimalist" | "premade" | "uploaded";

type FinalStripConfig = {
    editorMode: StripEditorMode;
    backgroundColor: string;
    borderColor: string;
    borderThickness: number;
    slotShapes: Record<number, string>;
    selectedFilter: string;
};
```

Suggested store fields/actions:

```ts
finalStripConfig: FinalStripConfig;
setFinalStripConfig: (config: FinalStripConfig) => void;
```

Default config:

```ts
{
    editorMode: "minimalist",
    backgroundColor: "#000000",
    borderColor: "#000000",
    borderThickness: 0,
    slotShapes: {},
    selectedFilter: "None",
}
```

Untouched slots should continue to default to `Basic` inside `MinimalistEditor`, because it already treats missing `slotShapes[index]` as `Basic`.

## Edit Page Flow

In `src/components/edit-minimalist/mobile/page.tsx`:

1. Import `setFinalStripConfig` from the store.
2. Add a `handleNext` function.
3. On Next:
   - save the current editor state into `finalStripConfig`
   - navigate to `/download`

Example shape:

```ts
const handleNext = () => {
    setFinalStripConfig({
        editorMode: "minimalist",
        backgroundColor: selectedStripColor,
        borderColor: selectedBorderColor,
        borderThickness,
        slotShapes,
        selectedFilter,
    });

    router.push("/download");
};
```

Then wrap the existing Next `ActionButton` in a button with `onClick={handleNext}`.

## Download Strip Rendering

In `src/components/download/mobile/page.tsx`:

1. Read `finalStripConfig` from `usePhotoboothSessionStore`.
2. Render `MinimalistEditor` with the saved config.
3. Set the printing preview width to `202px` relative to the mobile viewport:

```tsx
<MinimalistEditor
    className="..."
    backgroundColor={finalStripConfig.backgroundColor}
    borderColor={finalStripConfig.borderColor}
    borderThickness={finalStripConfig.borderThickness}
    slotShapes={finalStripConfig.slotShapes}
/>
```

`MinimalistEditor` currently owns its preview width from strip mode. To force a 202px printing preview, add an optional prop:

```ts
previewWidth?: number;
```

Then use:

```ts
const resolvedPreviewWidth = previewWidth ?? stripSpec.previewWidth;
```

This keeps existing editor previews unchanged and lets download use:

```tsx
previewWidth={202}
```

## Animation Sequence

The sequence should be:

1. Initial render:
   - curtain visible
   - `machine.svg` visible
   - `machine-top.svg` visible
   - photo strip hidden behind the top slot
   - buttons hidden
2. Curtain animates away.
3. When curtain animation completes:
   - set `isIntroDone` to `true`
   - begin printing animation
4. Photo strip animates downward.
5. When printing animation completes:
   - set `isPrintingDone` to `true`
   - show action buttons
   - restore page scroll if needed

Suggested state:

```ts
const [isIntroDone, setIsIntroDone] = useState(false);
const [isPrintingDone, setIsPrintingDone] = useState(false);
```

Suggested timing constants:

```ts
const CURTAIN_DURATION_SECONDS = 3.5;
const PRINT_DURATION_SECONDS = 3.5; // user-adjustable
```

The user can tune `PRINT_DURATION_SECONDS`.

## Print Masking

To prevent the photo from being visible above `machine-top.svg`, render the strip inside a clipped viewport.

Suggested structure:

```tsx
<div className="relative">
    <Image src="/ui/machine.svg" ... />

    <div className="absolute left-1/2 overflow-hidden ...">
        <motion.div
            initial={{ y: "-100%" }}
            animate={isIntroDone ? { y: 0 } : { y: "-100%" }}
            transition={{ duration: PRINT_DURATION_SECONDS, ease: "easeInOut" }}
            onAnimationComplete={() => setIsPrintingDone(true)}
        >
            <MinimalistEditor previewWidth={202} ... />
        </motion.div>
    </div>

    <Image src="/ui/machine-top.svg" className="absolute z-20 ..." />
</div>
```

Important layering:

- `machine.svg`: back layer
- strip mask/print viewport: middle layer
- `machine-top.svg`: front layer

The print viewport should begin at the machine slot and hide anything above it with `overflow-hidden`.

## Button Visibility

All buttons below the machine should be hidden while the print animation is ongoing.

Use `isPrintingDone`:

```tsx
{isPrintingDone && (
    <div className="flex flex-col ...">
        ...
    </div>
)}
```

This includes:

- Download
- Email input and Email button
- Scan QR
- Edit
- Retake
- Reset

## Gap Requirement

The existing `gap-[calc(60/412*100vw)]` is currently between the machine container and the button group.

Change the layout so the `60/412` gap starts from the bottom of the printed photo strip preview, not from the machine image.

Implementation approach:

1. Machine and animated strip live in one relative print area.
2. The printed strip contributes layout height after animation by reserving enough vertical space for the full printed strip.
3. Buttons are placed after that print area with:

```tsx
className="mt-[calc(60/412*100vw)]"
```

This makes the visual gap measure from the final strip bottom to the buttons.

## Download Action

The final downloadable output should be the same rendered strip, not a screenshot of the machine. The export should be a high-quality JPG generated from the full internal canvas, not from the 202px printing preview.

Follow-up implementation after visual printing:

1. Give `MinimalistEditor` an optional `onRender?: (dataUrl: string) => void` prop.
2. Give `MinimalistEditor` optional export controls:

```ts
renderMimeType?: "image/png" | "image/jpeg";
renderQuality?: number;
```

3. After `drawStrip()` finishes, call:

```ts
onRender?.(canvas.toDataURL(renderMimeType, renderQuality));
```

4. Store the latest rendered strip data URL in `MobileDownload`.
5. The Download button creates an `<a download="snapstrip.jpg">` using that data URL.

This keeps the machine animation separate from the final export.

QR and email actions are intentionally left visual-only for the first implementation pass.

## Verification Checklist

- TypeScript passes with `npx tsc --noEmit`.
- `/edit-minimalist` Next saves the full strip config before navigating.
- `/download` renders `machine.svg` and `machine-top.svg` before curtain completes.
- Strip is not visible above `machine-top.svg`.
- Strip preview is `202px` wide and height is automatic/proportional.
- Buttons are hidden until printing completes.
- The gap from printed strip bottom to buttons is `calc(60/412*100vw)`.
- Downloaded JPG is only the final strip, not the surrounding machine UI.
