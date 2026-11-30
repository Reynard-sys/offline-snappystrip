# Custom Photostrip Creator Implementation Details

This document explains how to implement the custom photostrip feature in an existing Next.js app. It is written as a build handoff: follow it step by step to recreate the working flow.

## Feature Goal

Build a browser-only photobooth flow where a user can:

- Upload a PNG strip design.
- Move, resize, and rotate the uploaded strip design.
- Define exactly 3 photo slots.
- Move, resize, rotate, and shape each photo slot.
- Add per-slot border thickness and border color.
- Preview the strip with transparent holes where photos will go.
- Save the custom strip into app state.
- Take 3 timed photos.
- Generate and download a final `1200 x 2800` PNG.

The core idea is that the uploaded strip becomes a transparent overlay. The photo slot areas are cut out of that overlay so captured photos remain visible underneath.

## Recommended Route Flow

```txt
/customize -> /select -> /capture -> /check -> /retake?i=0 -> /download
```

Route behavior:

```txt
/customize
  User uploads and maps a custom strip.

/select
  User chooses timer. Shot count is forced to 3.

/capture
  User takes 3 timed camera shots.

/check
  User reviews all 3 shots and can retake individual shots.

/retake?i=0
  User retakes a single indexed shot.

/download
  App composites captured photos + transparent overlay + slot borders.
```

## Coordinate System

Use two coordinate spaces:

```txt
Preview canvas: 600 x 1400
Export canvas:  1200 x 2800
Scale factor:    2
```

All editor controls work in preview coordinates. When saving, export x/y/width/height/border thickness are multiplied by `2`.

Keep rotation in degrees. Do not scale rotation.

## Data Model

Use this shape for each slot:

```ts
export type SlotShape = "rect" | "circle";

export type SlotBorder = {
  thickness: number;
  color: string;
};

export type PreviewSlot = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  shape: SlotShape;
  border: SlotBorder;
};
```

Use this shape for the uploaded strip transform:

```ts
export type OverlayTransform = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};
```

Use this shape for the saved custom strip:

```ts
export type CustomStrip = {
  id: string;
  name: string;
  type: "custom";
  width: number;
  height: number;
  overlayDataUrl: string;
  overlayTransform?: OverlayTransform;
  photos: ExportSlot[];
  createdAt: number;
};
```

Important: `overlayDataUrl` should usually be the normalized `1200 x 2800` transparent overlay after transform and cutouts are applied. This keeps the download compositor simple and avoids reapplying transform later.

## Default Constants

Create a constants file like `src/lib/customStrip/constants.ts`.

```ts
export const PREVIEW_WIDTH = 600;
export const PREVIEW_HEIGHT = 1400;

export const EXPORT_WIDTH = 1200;
export const EXPORT_HEIGHT = 2800;

export const SCALE_TO_EXPORT = EXPORT_WIDTH / PREVIEW_WIDTH;

export const DEFAULT_SLOT_WIDTH = 490;
export const DEFAULT_SLOT_HEIGHT = Math.round((DEFAULT_SLOT_WIDTH * 9) / 16);

export const DEFAULT_SLOT_BORDER = {
  thickness: 0,
  color: "#ffffff",
};

export const DEFAULT_OVERLAY_TRANSFORM = {
  x: 0,
  y: 0,
  width: PREVIEW_WIDTH,
  height: PREVIEW_HEIGHT,
  rotation: 0,
};

export const DEFAULT_SLOTS = [
  {
    id: "slot-1",
    x: 55,
    y: 80,
    width: DEFAULT_SLOT_WIDTH,
    height: DEFAULT_SLOT_HEIGHT,
    rotation: 0,
    shape: "rect",
    border: { ...DEFAULT_SLOT_BORDER },
  },
  {
    id: "slot-2",
    x: 55,
    y: 390,
    width: DEFAULT_SLOT_WIDTH,
    height: DEFAULT_SLOT_HEIGHT,
    rotation: 0,
    shape: "rect",
    border: { ...DEFAULT_SLOT_BORDER },
  },
  {
    id: "slot-3",
    x: 55,
    y: 700,
    width: DEFAULT_SLOT_WIDTH,
    height: DEFAULT_SLOT_HEIGHT,
    rotation: 0,
    shape: "rect",
    border: { ...DEFAULT_SLOT_BORDER },
  },
] as const;
```

When cloning defaults into React state, deep clone the `border` object:

```ts
function cloneDefaultSlots() {
  return DEFAULT_SLOTS.map((slot) => ({
    ...slot,
    border: { ...slot.border },
  }));
}
```

## Zustand Store

Add custom strip state to your existing session store.

```ts
type PhotoBoothState = {
  timer: number;
  shotCount: number;
  shots: string[];
  useCustomStrip: boolean;
  customStrip: CustomStrip | null;
  setTimer: (timer: number) => void;
  setShotCount: (shotCount: number) => void;
  setShots: (shots: string[]) => void;
  replaceShot: (index: number, dataUrl: string) => void;
  setCustomStrip: (customStrip: CustomStrip) => void;
  clearCustomStrip: () => void;
  resetCaptureSession: () => void;
  resetSession: () => void;
};
```

Recommended action behavior:

```ts
setCustomStrip: (customStrip) =>
  set({
    customStrip,
    useCustomStrip: true,
    shotCount: 3,
    shots: [],
  });
```

Use `resetCaptureSession()` when you only want to clear timer/photos/filter. Use `resetSession()` when you intentionally want to delete the custom strip too.

## File Structure

Recommended files:

```txt
src/app/customize/page.tsx
src/app/select/page.tsx
src/app/capture/page.tsx
src/app/check/page.tsx
src/app/retake/page.tsx
src/app/download/page.tsx

src/components/custom-strip/CustomStripCreator.tsx
src/components/custom-strip/StripCanvasEditor.tsx
src/components/custom-strip/OverlayUploader.tsx
src/components/custom-strip/OverlayControls.tsx
src/components/custom-strip/SlotControls.tsx
src/components/custom-strip/CoordinatePreview.tsx

src/lib/customStrip/constants.ts
src/lib/customStrip/types.ts
src/lib/customStrip/coordinates.ts
src/lib/customStrip/imageUtils.ts
src/lib/customStrip/shapePaths.ts
src/lib/customStrip/drawImageCover.ts
src/lib/customStrip/overlayCutouts.ts
src/lib/customStrip/slotBorders.ts
src/lib/customStrip/exportCustomStrip.ts
src/lib/customStrip/compositeFinalStrip.ts

src/lib/camera/captureVideoFrame.ts
src/lib/store.ts
```

## Step 1: Upload PNG

In `OverlayUploader`, use a hidden file input and validate client-side.

Validation:

```txt
File type: image/png or .png
Max size: 5MB
```

Implementation:

```ts
function handleUpload(file: File | null) {
  if (!file) return;

  const isPng = file.type === "image/png" || file.name.endsWith(".png");
  if (!isPng) {
    setError("Please upload a PNG strip design.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setError("Please upload a PNG smaller than 5MB for this MVP.");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === "string") {
      setOverlayDataUrl(reader.result);
    }
  };
  reader.readAsDataURL(file);
}
```

## Step 2: Editor State

In `CustomStripCreator`, keep all editor state local until the user clicks `Use This Strip`.

```ts
const [stripName, setStripName] = useState("My Custom Strip");
const [overlayDataUrl, setOverlayDataUrl] = useState<string | null>(null);
const [overlayTransform, setOverlayTransform] =
  useState<OverlayTransform>(cloneDefaultOverlayTransform);
const [slots, setSlots] = useState<PreviewSlot[]>(cloneDefaultSlots);
const [selectedSlotId, setSelectedSlotId] = useState(DEFAULT_SLOTS[0].id);
```

Update slot:

```ts
function updateSlot(slotId: string, patch: Partial<PreviewSlot>) {
  setSlots((current) =>
    current.map((slot) => {
      if (slot.id !== slotId) return slot;

      const next = { ...slot, ...patch };
      return {
        ...next,
        x: clamp(next.x, 0, PREVIEW_WIDTH - next.width),
        y: clamp(next.y, 0, PREVIEW_HEIGHT - next.height),
      };
    }),
  );
}
```

Update overlay transform:

```ts
function updateOverlayTransform(patch: Partial<OverlayTransform>) {
  setOverlayTransform((current) => ({
    ...current,
    ...patch,
  }));
}
```

## Step 3: Slot Controls

Slot controls should support:

```txt
Slot 1 / Slot 2 / Slot 3 selection
X slider
Y slider
Width slider
Rotation slider
Shape select: rect/circle
Border thickness slider
Border color picker
Reset slot
```

Keep slot photo area at 16:9:

```ts
function updateWidth(width: number) {
  const height = Math.round((width * 9) / 16);
  onChangeSlot(activeSlot.id, {
    width,
    height,
    x: Math.min(activeSlot.x, PREVIEW_WIDTH - width),
    y: Math.min(activeSlot.y, PREVIEW_HEIGHT - height),
  });
}
```

Border update:

```ts
onChangeSlot(activeSlot.id, {
  border: {
    ...activeSlot.border,
    thickness: value,
  },
});
```

Color update:

```ts
onChangeSlot(activeSlot.id, {
  border: {
    ...activeSlot.border,
    color: event.target.value,
  },
});
```

## Step 4: Uploaded Strip Controls

Add `OverlayControls` for the uploaded design.

Controls:

```txt
Design X
Design Y
Design Size
Design Rotation
Reset Design
```

Keep the uploaded design at the strip aspect ratio when resizing:

```ts
function updateWidth(width: number) {
  onChange({
    width,
    height: Math.round(width * (PREVIEW_HEIGHT / PREVIEW_WIDTH)),
  });
}
```

Suggested ranges:

```txt
Design X:        -600 to 600
Design Y:        -1400 to 1400
Design Size:     240 to 900
Design Rotation: -30 to 30
```

## Step 5: Canvas Rendering

The creator canvas should render in this order:

```txt
1. Transparency checkerboard
2. Uploaded strip design, transformed
3. Transparent cutouts for photo slots
4. Slot guide fill
5. Slot border preview
6. Dashed selected/unselected guide outline
7. Slot labels
```

Render effect:

```ts
useEffect(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  async function render() {
    let overlayImg: HTMLImageElement | null = null;

    if (overlayDataUrl) {
      overlayImg = await loadImage(overlayDataUrl);
    }

    drawCreatorCanvas(
      ctx,
      overlayImg,
      slots,
      selectedSlotId,
      overlayTransform,
    );
  }

  render();
}, [overlayDataUrl, overlayTransform, slots, selectedSlotId]);
```

Canvas:

```tsx
<canvas
  ref={canvasRef}
  width={600}
  height={1400}
  className="aspect-[3/7] max-h-[72vh] w-full max-w-[430px] touch-none"
/>
```

## Step 6: Draw Transformed Overlay

Use a helper that draws the uploaded PNG at x/y/size/rotation.

```ts
export function drawTransformedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  transform: OverlayTransform,
) {
  const cx = transform.x + transform.width / 2;
  const cy = transform.y + transform.height / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.translate(-cx, -cy);
  ctx.drawImage(
    img,
    transform.x,
    transform.y,
    transform.width,
    transform.height,
  );
  ctx.restore();
}
```

## Step 7: Cut Transparent Slot Holes

The transparent holes are created with `globalCompositeOperation = "destination-out"`.

```ts
export function cutSlotArea(
  ctx: CanvasRenderingContext2D,
  slot: PreviewSlot | ExportSlot,
) {
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";

  if (slot.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((slot.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  applySlotPath(ctx, slot);
  ctx.fillStyle = "#000000";
  ctx.fill();
  ctx.restore();
}
```

This is the key operation that makes the uploaded strip empty/transparent where photos will go.

## Step 8: Shape Paths

Support `rect` and `circle` first.

```ts
export function applySlotPath(ctx: CanvasRenderingContext2D, slot: Slot) {
  const { x, y, width, height, shape } = slot;

  ctx.beginPath();

  if (shape === "circle") {
    ctx.ellipse(
      x + width / 2,
      y + height / 2,
      width / 2,
      height / 2,
      0,
      0,
      Math.PI * 2,
    );
    return;
  }

  ctx.rect(x, y, width, height);
}
```

## Step 9: Draw Slot Borders

Slot borders should be drawn after the overlay so they appear on top in the final PNG.

```ts
export function drawSlotBorder(ctx: CanvasRenderingContext2D, slot: Slot) {
  const thickness = slot.border?.thickness ?? 0;
  if (thickness <= 0) return;

  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;

  ctx.save();

  if (slot.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((slot.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  applySlotPath(ctx, slot);
  ctx.lineWidth = thickness;
  ctx.strokeStyle = slot.border?.color || "#ffffff";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}
```

## Step 10: Coordinate Scaling

Scale slot coordinates and border thickness when saving/exporting.

```ts
export function scaleSlotToExport(slot: PreviewSlot): ExportSlot {
  return {
    id: slot.id,
    x: Math.round(slot.x * SCALE_TO_EXPORT),
    y: Math.round(slot.y * SCALE_TO_EXPORT),
    width: Math.round(slot.width * SCALE_TO_EXPORT),
    height: Math.round(slot.height * SCALE_TO_EXPORT),
    rotation: Number(slot.rotation || 0),
    shape: slot.shape || "rect",
    border: {
      thickness: Math.round((slot.border?.thickness ?? 0) * SCALE_TO_EXPORT),
      color: slot.border?.color || "#ffffff",
    },
  };
}
```

Scale overlay transform:

```ts
export function scaleOverlayTransformToExport(
  overlayTransform: OverlayTransform,
): OverlayTransform {
  return {
    x: Math.round(overlayTransform.x * SCALE_TO_EXPORT),
    y: Math.round(overlayTransform.y * SCALE_TO_EXPORT),
    width: Math.round(overlayTransform.width * SCALE_TO_EXPORT),
    height: Math.round(overlayTransform.height * SCALE_TO_EXPORT),
    rotation: Number(overlayTransform.rotation || 0),
  };
}
```

Build export config:

```ts
export function buildCustomStripConfig(
  slots: PreviewSlot[],
  overlayTransform?: OverlayTransform,
) {
  return {
    width: EXPORT_WIDTH,
    height: EXPORT_HEIGHT,
    overlay: overlayTransform
      ? scaleOverlayTransformToExport(overlayTransform)
      : undefined,
    photos: slots.map(scaleSlotToExport),
  };
}
```

## Step 11: Export Transparent Overlay PNG

Create a `1200 x 2800` canvas, draw the uploaded design with the export transform, cut the export slot holes, then return a PNG data URL.

```ts
export async function exportOverlayPng(
  overlayDataUrl: string,
  slots: PreviewSlot[] = [],
  overlayTransform?: OverlayTransform,
) {
  const img = await loadImage(overlayDataUrl);

  const canvas = createOverlayCanvasWithCutouts(
    img,
    EXPORT_WIDTH,
    EXPORT_HEIGHT,
    slots.map(scaleSlotToExport),
    overlayTransform
      ? scaleOverlayTransformToExport(overlayTransform)
      : undefined,
  );

  return canvas.toDataURL("image/png");
}
```

Use this same helper for:

```txt
Download Overlay
Use This Strip
```

This ensures the saved custom strip already contains a normalized transparent overlay.

## Step 12: Save Custom Strip

When the user clicks `Use This Strip`:

```ts
async function handleUseThisStrip() {
  if (!overlayDataUrl) {
    setError("Upload a PNG strip design first.");
    return;
  }

  const config = buildCustomStripConfig(slots, overlayTransform);
  const overlayWithCutouts = await exportOverlayPng(
    overlayDataUrl,
    slots,
    overlayTransform,
  );

  setCustomStrip({
    id: `custom-${Date.now()}`,
    name: stripName.trim() || "Custom Strip",
    type: "custom",
    width: config.width,
    height: config.height,
    overlayDataUrl: overlayWithCutouts,
    overlayTransform: config.overlay,
    photos: config.photos,
    createdAt: Date.now(),
  });

  router.push("/select");
}
```

Important: The saved `overlayDataUrl` is already normalized. In your final compositor, treat it as an overlay image at `0,0,1200,2800`.

## Step 13: Download JSON

Export JSON for debugging/importing future templates.

```ts
export function buildExportJson(
  slots: PreviewSlot[],
  overlayTransform?: OverlayTransform,
) {
  return {
    CustomStrip: buildCustomStripConfig(slots, overlayTransform),
  };
}
```

Example JSON:

```json
{
  "CustomStrip": {
    "width": 1200,
    "height": 2800,
    "overlay": {
      "x": 0,
      "y": 0,
      "width": 1200,
      "height": 2800,
      "rotation": 0
    },
    "photos": [
      {
        "id": "slot-1",
        "x": 110,
        "y": 160,
        "width": 980,
        "height": 552,
        "rotation": 0,
        "shape": "rect",
        "border": {
          "thickness": 0,
          "color": "#ffffff"
        }
      }
    ]
  }
}
```

## Step 14: Capture 3 Photos

Use current browser camera APIs. Store captured shots as JPEG data URLs.

```ts
export function captureVideoFrameAsJpeg(video: HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  const videoRatio = video.videoWidth / video.videoHeight;
  const targetRatio = 16 / 9;

  let sx = 0;
  let sy = 0;
  let sw = video.videoWidth;
  let sh = video.videoHeight;

  if (videoRatio > targetRatio) {
    sw = video.videoHeight * targetRatio;
    sx = (video.videoWidth - sw) / 2;
  } else {
    sh = video.videoWidth / targetRatio;
    sy = (video.videoHeight - sh) / 2;
  }

  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", 0.92);
}
```

Capture sequence:

```ts
for (let i = 0; i < 3; i += 1) {
  await runCountdown(timer);
  captured.push(captureVideoFrameAsJpeg(video));
  await wait(450);
}

setShots(captured);
router.push("/check");
```

## Step 15: Final PNG Composite

Final render order:

```txt
1. White background
2. Captured photos clipped into mapped slots
3. Transparent normalized overlay on top
4. Slot borders on top
5. Export PNG
```

Composite function:

```ts
export async function generateCustomStripPng({
  shots,
  customStrip,
}: {
  shots: string[];
  customStrip: CustomStrip;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = customStrip.width || 1200;
  canvas.height = customStrip.height || 2800;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < customStrip.photos.length; i += 1) {
    const slot = customStrip.photos[i];
    const img = await loadImage(shots[i]);

    ctx.save();

    const cx = slot.x + slot.width / 2;
    const cy = slot.y + slot.height / 2;

    if (slot.rotation) {
      ctx.translate(cx, cy);
      ctx.rotate((slot.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }

    applySlotPath(ctx, slot);
    ctx.clip();
    drawImageCover(ctx, img, slot.x, slot.y, slot.width, slot.height);
    ctx.restore();
  }

  const overlay = await loadImage(customStrip.overlayDataUrl);
  ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);

  customStrip.photos.forEach((slot) => {
    drawSlotBorder(ctx, slot);
  });

  return canvas.toDataURL("image/png");
}
```

If you choose to store the raw uploaded PNG instead of the normalized transparent overlay, then the final compositor must call `drawOverlayWithCutouts(ctx, overlay, width, height, photos, customStrip.overlayTransform)`. Do not apply transform twice.

## Step 16: Retake Flow

Use `/retake?i=<index>` and replace one shot in Zustand.

```ts
replaceShot: (index, dataUrl) =>
  set((state) => {
    const nextShots = [...state.shots];
    nextShots[index] = dataUrl;
    return { shots: nextShots };
  });
```

Guard against invalid indexes:

```ts
if (index < 0 || index > 2 || shots.length < 3) {
  router.replace("/check");
}
```

## Step 17: Route Guards

Add lightweight guards in client pages:

```ts
if (!useCustomStrip || !customStrip) {
  router.replace("/customize");
}

if (shots.length < 3) {
  router.replace("/capture");
}
```

Use these guards in:

```txt
/capture
/check
/retake
/download
```

## Step 18: UI Layout Recommendation

For `/customize`, use a 3-column desktop layout:

```txt
Left column:
  Design name
  Upload Strip Design
  Download JSON
  Download Overlay
  Start Over

Center column:
  600 x 1400 canvas preview

Right column:
  Photo Slots controls
  Strip Design controls
  Coordinate preview
```

On mobile, stack columns vertically:

```txt
Design controls
Canvas
Slot controls
Strip controls
Coordinates
```

## Step 19: Edge Cases

Handle these states:

```txt
No PNG uploaded:
  Disable Download Overlay.
  Block Use This Strip and show error.

Wrong file type:
  Show "Please upload a PNG strip design."

File larger than 5MB:
  Show "Please upload a PNG smaller than 5MB for this MVP."

Missing custom strip:
  Redirect to /customize.

Missing shots:
  Redirect to /capture.

Failed image load:
  Show retry message.

Failed final export:
  Show retry message.
```

## Step 20: Testing Checklist

Creator:

- Upload a transparent PNG.
- Upload a non-transparent PNG.
- Try uploading a non-PNG and confirm validation.
- Try uploading a large PNG and confirm validation.
- Move each photo slot.
- Resize each slot and confirm 16:9 is preserved.
- Rotate each slot.
- Change slot shape to circle.
- Add border thickness to each slot.
- Change each slot border color.
- Move uploaded strip design.
- Resize uploaded strip design.
- Rotate uploaded strip design.
- Confirm slot areas appear transparent over the uploaded design.
- Download JSON and verify scaled coordinates.
- Download Overlay and open it; slot areas should be transparent.
- Click Use This Strip and confirm navigation to `/select`.

Photobooth:

- Select a timer.
- Capture 3 photos.
- Confirm `/check` shows all 3 photos.
- Retake photo 1.
- Retake photo 2.
- Retake photo 3.
- Continue to `/download`.
- Generate final PNG.
- Download final PNG.
- Open final PNG and verify:
  - Photos are under the overlay.
  - Transparent cutouts reveal photos.
  - Slot borders are on top.
  - Rotation matches preview.
  - Circle slots clip correctly.
  - Final size is `1200 x 2800`.

Device tests:

- Desktop Chrome/Edge.
- Mobile Safari or Chrome.
- Front camera permission accepted.
- Front camera permission denied.
- Page reload after creating a strip.

## Common Bugs

### Photos are hidden by the uploaded strip

Cause: Overlay was drawn without cutouts.

Fix: Ensure `exportOverlayPng()` uses `createOverlayCanvasWithCutouts()` and that `cutSlotArea()` uses `destination-out`.

### Overlay is shifted in final PNG

Cause: The app stored a normalized transformed overlay but also reapplied `overlayTransform` during final rendering.

Fix: Pick one strategy:

```txt
Strategy A:
  Store normalized overlay with transform already applied.
  Final render draws overlay at 0,0.

Strategy B:
  Store raw upload + transform.
  Final render applies transform.
```

Do not mix both.

### Border looks too thin in final PNG

Cause: Border thickness was not scaled from preview to export.

Fix: Multiply border thickness by `SCALE_TO_EXPORT` in `scaleSlotToExport()`.

### Rotation clips wrong area

Cause: Path was clipped before rotation.

Fix: Apply transforms first, then call `applySlotPath()`, then `ctx.clip()`.

Correct order:

```ts
ctx.save();
ctx.translate(cx, cy);
ctx.rotate(rotationRadians);
ctx.translate(-cx, -cy);
applySlotPath(ctx, slot);
ctx.clip();
drawImageCover(ctx, img, slot.x, slot.y, slot.width, slot.height);
ctx.restore();
```

### Canvas drag feels off on mobile

Cause: Canvas is visually scaled, but pointer math uses CSS pixels.

Fix: Convert pointer coordinates into canvas coordinates:

```ts
const rect = canvas.getBoundingClientRect();
const scaleX = canvas.width / rect.width;
const scaleY = canvas.height / rect.height;

return {
  x: (event.clientX - rect.left) * scaleX,
  y: (event.clientY - rect.top) * scaleY,
};
```

## Build Order Summary

Recommended implementation order:

```txt
1. Add types and constants.
2. Add Zustand custom strip state.
3. Add image loading helper.
4. Add shape path helper.
5. Add overlay transform and cutout helpers.
6. Add slot border helper.
7. Add coordinate scaling helpers.
8. Build /customize shell.
9. Add PNG uploader.
10. Add canvas preview.
11. Add draggable slot movement.
12. Add slot controls.
13. Add overlay design controls.
14. Add coordinate JSON preview.
15. Add Download JSON.
16. Add Download Overlay.
17. Add Use This Strip save action.
18. Force 3-shot mode in /select.
19. Wire /capture.
20. Wire /check and /retake.
21. Wire final /download compositor.
22. Run full browser and mobile tests.
```

## Definition of Done

The feature is done when this is true:

```txt
A user can upload a strip design, adjust the uploaded design, map 3 photo slots, add optional slot borders, take 3 timed photos, and download a final 1200 x 2800 PNG where the photos appear through transparent cutouts in the custom strip.
```
