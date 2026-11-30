# Premade Strip Complete Implementation Guide

## Goal

Build the premade strip flow so:

- `IG story` uses `public/premade/ig`
- `Standard 3` uses `public/premade/3strip`
- `Standard 4` uses `public/premade/4strip`
- App previews use optimized WebP files from each `previews` folder.
- The real downloaded file uses full-resolution PNG files from each `exports` folder.
- A strip for one family never appears in another family's picker.

Important asset rule:

- `previewSrc` is for anything visible in the app: picker buttons, `/edit-premade`, and the `/download` printing preview.
- `exportSrc` is for the actual final canvas render that gets downloaded.

This guide assumes the preview generation script already exists:

```bash
npm run premade:previews
```

That script creates files like:

```txt
public/premade/4strip/exports/S4D2.png
public/premade/4strip/previews/S4D2.webp
```

## Before You Start

The current implementation in `src/components/edit-premade/mobile/page.tsx` still treats premade designs as frame shapes:

```ts
const [selectedStrip, setSelectedStrip] = useState(savedPremadeShape);
```

That needs to go away. Premade strip selection should save a real strip id, not `Basic`, `Heart`, `Circle`, or `Star`.

Also note the current app uses Next.js 16. The local docs say files in `public` are referenced from `/`, so `public/premade/4strip/previews/S4D2.webp` becomes:

```ts
"/premade/4strip/previews/S4D2.webp"
```

Do not add query strings to local `next/image` sources unless `next.config.ts` is configured for them.

## Step 1: Keep The Asset Folders Like This

Do not create a separate `templates` folder. Only use `previews` and `exports`.

```txt
public/
  premade/
    ig/
      exports/
        IGD2.png
        IGD3.png
      previews/
        IGD2.webp
        IGD3.webp

    3strip/
      exports/
        S3D2.png
        S3D3.png
      previews/
        S3D2.webp
        S3D3.webp

    4strip/
      exports/
        S4D2.png
        S4D3.png
      previews/
        S4D2.webp
        S4D3.webp
```

When you add new Figma exports, put the PNGs in the matching `exports` folder, then run:

```bash
npm run premade:previews
```

## Step 2: Create The Premade Registry

Create this folder:

```txt
src/data/premade-strips/
```

Use this structure:

```txt
src/data/premade-strips/
  types.ts
  make-strip.ts
  ig.ts
  standard-3.ts
  standard-4.ts
  index.ts
```

This keeps the app imports simple:

```ts
import { PREMADE_STRIPS_BY_MODE } from "@/data/premade-strips";
```

but keeps the actual coordinates split by family.

### `src/data/premade-strips/types.ts`

```ts
export type StripMode = "IG story" | "Standard 3" | "Standard 4";
export type PremadeFolder = "ig" | "3strip" | "4strip";

export type PremadeSlot = {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    radius?: number;
};

export type PremadeStrip = {
    id: string;
    mode: StripMode;
    name: string;
    previewSrc: string;
    exportSrc: string;
    width: number;
    height: number;
    slots: PremadeSlot[];
};

export const stripModes: StripMode[] = ["IG story", "Standard 3", "Standard 4"];

export function isStripMode(value: string | null | undefined): value is StripMode {
    return value === "IG story" || value === "Standard 3" || value === "Standard 4";
}
```

### `src/data/premade-strips/make-strip.ts`

```ts
import type { PremadeFolder, PremadeSlot, PremadeStrip, StripMode } from "./types";

export const makeStrip = (
    mode: StripMode,
    folder: PremadeFolder,
    assetName: string,
    width: number,
    height: number,
    slots: PremadeSlot[],
): PremadeStrip => ({
    id: `${folder}-${assetName.toLowerCase()}`,
    mode,
    name: assetName,
    previewSrc: `/premade/${folder}/previews/${assetName}.webp`,
    exportSrc: `/premade/${folder}/exports/${assetName}.png`,
    width,
    height,
    slots,
});
```

### `src/data/premade-strips/ig.ts`

```ts
import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeIgStrip = (assetName: string, slots: PremadeSlot[]) =>
    makeStrip("IG story", "ig", assetName, 2160, 3840, slots);

export const igStrips = [
    makeIgStrip("IGD2", [
        // TODO: Replace with IGD2's real Figma slot coordinates in 2160 x 3840 pixels.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD3", [
        // TODO: Replace with IGD3's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD4", [
        // TODO: Replace with IGD4's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD5", [
        // TODO: Replace with IGD5's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD6", [
        // TODO: Replace with IGD6's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD7", [
        // TODO: Replace with IGD7's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD8", [
        // TODO: Replace with IGD8's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD9", [
        // TODO: Replace with IGD9's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
    makeIgStrip("IGD10", [
        // TODO: Replace with IGD10's real Figma slot coordinates.
        { x: 240, y: 360, width: 1680, height: 1120 },
        { x: 240, y: 1520, width: 1680, height: 1120 },
        { x: 240, y: 2680, width: 1680, height: 840 },
    ]),
];
```

### `src/data/premade-strips/standard-3.ts`

```ts
import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeStandard3Strip = (assetName: string, slots: PremadeSlot[]) =>
    makeStrip("Standard 3", "3strip", assetName, 1200, 2800, slots);

export const standard3Strips = [
    makeStandard3Strip("S3D2", [
        // TODO: Replace with S3D2's real Figma slot coordinates in 1200 x 2800 pixels.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D3", [
        // TODO: Replace with S3D3's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D4", [
        // TODO: Replace with S3D4's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D5", [
        // TODO: Replace with S3D5's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D6", [
        // TODO: Replace with S3D6's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D7", [
        // TODO: Replace with S3D7's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D8", [
        // TODO: Replace with S3D8's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D9", [
        // TODO: Replace with S3D9's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D10", [
        // TODO: Replace with S3D10's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 740 },
        { x: 82, y: 980, width: 1036, height: 740 },
        { x: 82, y: 1800, width: 1036, height: 740 },
    ]),
];
```

### `src/data/premade-strips/standard-4.ts`

```ts
import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeStandard4Strip = (assetName: string, slots: PremadeSlot[]) =>
    makeStrip("Standard 4", "4strip", assetName, 1200, 3600, slots);

export const standard4Strips = [
    makeStandard4Strip("S4D2", [
        // TODO: Replace with S4D2's real Figma slot coordinates in 1200 x 3600 pixels.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D3", [
        // TODO: Replace with S4D3's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D4", [
        // TODO: Replace with S4D4's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D5", [
        // TODO: Replace with S4D5's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D6", [
        // TODO: Replace with S4D6's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D7", [
        // TODO: Replace with S4D7's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D8", [
        // TODO: Replace with S4D8's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D9", [
        // TODO: Replace with S4D9's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D10", [
        // TODO: Replace with S4D10's real Figma slot coordinates.
        { x: 82, y: 160, width: 1036, height: 700 },
        { x: 82, y: 920, width: 1036, height: 700 },
        { x: 82, y: 1680, width: 1036, height: 700 },
        { x: 82, y: 2440, width: 1036, height: 700 },
    ]),
];
```

### `src/data/premade-strips/index.ts`

```ts
import { igStrips } from "./ig";
import { standard3Strips } from "./standard-3";
import { standard4Strips } from "./standard-4";
import type { PremadeStrip, StripMode } from "./types";

export type { PremadeSlot, PremadeStrip, StripMode } from "./types";
export { isStripMode, stripModes } from "./types";

export const PREMADE_STRIPS_BY_MODE: Record<StripMode, PremadeStrip[]> = {
    "IG story": igStrips,
    "Standard 3": standard3Strips,
    "Standard 4": standard4Strips,
};

export function findPremadeStrip(mode: StripMode, stripId: string | null | undefined) {
    const strips = PREMADE_STRIPS_BY_MODE[mode];
    return strips.find((strip) => strip.id === stripId) ?? strips[0] ?? null;
}
```

The slot coordinates above are placeholders. Replace each individual strip's `slots` array with that design's real transparent-hole positions from Figma. Do not share one slot array for an entire mode unless those specific designs truly have identical cutouts. Keep coordinates in export pixels, not preview pixels.

Maintenance rule: when adding or fixing a strip, edit only that family file. For example, `S4D11` belongs in `src/data/premade-strips/standard-4.ts`; `IGD11` belongs in `src/data/premade-strips/ig.ts`.

## Step 3: Update The Session Store

Edit this file:

```txt
src/stores/photobooth-session-store.tsx
```

At the top, add this import:

```ts
import type { StripMode } from "@/data/premade-strips";
```

After `CustomStripConfig`, add:

```ts
export type PremadeStripConfig = {
    stripId: string;
    mode: StripMode;
};
```

Update `FinalStripConfig` so it includes `premadeStrip`:

```ts
export type FinalStripConfig = {
    editorMode: StripEditorMode;
    backgroundColor: string;
    borderColor: string;
    borderThickness: number;
    slotShapes: Record<number, string>;
    selectedFilter: string;
    customStrip: CustomStripConfig | null;
    premadeStrip: PremadeStripConfig | null;
};
```

Update `defaultFinalStripConfig`:

```ts
const defaultFinalStripConfig: FinalStripConfig = {
    editorMode: "minimalist",
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
    borderThickness: 0,
    slotShapes: {},
    selectedFilter: "None",
    customStrip: null,
    premadeStrip: null,
};
```

Then every existing `setFinalStripConfig({ ... })` call in minimalist/uploaded/custom flows must include:

```ts
premadeStrip: null,
```

For the premade flow only, it will save a real value:

```ts
premadeStrip: {
    stripId: selectedStrip.id,
    mode: selectedStrip.mode,
},
```

## Step 4: Create The Premade Preview Component

Create this file:

```txt
src/components/ui/premade-strip-preview.tsx
```

Put this in it:

```tsx
"use client";

import type { PremadeStrip } from "@/data/premade-strips";
import Image from "next/image";

type PremadeStripPreviewProps = {
    strip: PremadeStrip;
    photos: string[];
    previewWidth?: number;
};

export default function PremadeStripPreview({
    strip,
    photos,
    previewWidth = 228,
}: PremadeStripPreviewProps) {
    const previewHeight = (previewWidth / strip.width) * strip.height;
    const scale = previewWidth / strip.width;

    return (
        <div
            className="relative overflow-hidden"
            style={{
                width: `calc(${previewWidth}/412*100vw)`,
                height: `calc(${previewHeight}/412*100vw)`,
            }}
            aria-label={`${strip.name} premade strip preview`}
        >
            {strip.slots.map((slot, index) => {
                const photo = photos[index];
                if (!photo) return null;

                return (
                    <div
                        key={`${strip.id}-slot-${index}`}
                        className="absolute overflow-hidden bg-white"
                        style={{
                            left: `calc(${slot.x * scale}/412*100vw)`,
                            top: `calc(${slot.y * scale}/412*100vw)`,
                            width: `calc(${slot.width * scale}/412*100vw)`,
                            height: `calc(${slot.height * scale}/412*100vw)`,
                            borderRadius: slot.radius ? `calc(${slot.radius * scale}/412*100vw)` : undefined,
                            transform: slot.rotation ? `rotate(${slot.rotation}deg)` : undefined,
                        }}
                    >
                        <img
                            src={photo}
                            alt=""
                            className="h-full w-full object-cover"
                            draggable={false}
                        />
                    </div>
                );
            })}

            <Image
                src={strip.previewSrc}
                alt=""
                fill
                sizes={`${previewWidth}px`}
                className="pointer-events-none object-contain"
            />
        </div>
    );
}
```

Why `<img>` for photos: captured/uploaded photos are often `blob:` URLs, and raw `<img>` is simpler for local object URLs. Use `next/image` for the premade overlay because it is a stable public asset.

## Step 5: Create The Premade Picker Component

Create this file:

```txt
src/components/ui/premade-strip-picker.tsx
```

Put this in it:

```tsx
"use client";

import { PREMADE_STRIPS_BY_MODE, type StripMode } from "@/data/premade-strips";
import Image from "next/image";

type PremadeStripPickerProps = {
    mode: StripMode;
    selectedStripId: string;
    onSelectStrip: (stripId: string) => void;
};

export default function PremadeStripPicker({
    mode,
    selectedStripId,
    onSelectStrip,
}: PremadeStripPickerProps) {
    const strips = PREMADE_STRIPS_BY_MODE[mode];

    return (
        <div className="w-[calc(360/412*100vw)] rounded-[calc(8/412*100vw)] bg-white px-[calc(18/412*100vw)] py-[calc(18/412*100vw)] shadow-[4px_4px_0px_0px_#43588d]">
            <h2 className="mb-[calc(14/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold text-[#3D3538]">
                Strip Design
            </h2>
            <div className="grid grid-cols-4 gap-[calc(10/412*100vw)]">
                {strips.map((strip) => {
                    const isSelected = strip.id === selectedStripId;

                    return (
                        <button
                            key={strip.id}
                            type="button"
                            aria-label={strip.name}
                            aria-pressed={isSelected}
                            onClick={() => onSelectStrip(strip.id)}
                            className={`relative aspect-[3/4] overflow-hidden rounded-[calc(6/412*100vw)] border bg-white ${
                                isSelected ? "border-[#3D568F] ring-2 ring-[#e9aebb]" : "border-[#D9D9D9]"
                            }`}
                        >
                            <Image
                                src={strip.previewSrc}
                                alt=""
                                fill
                                sizes="80px"
                                className="object-cover"
                            />
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
```

This component only reads `PREMADE_STRIPS_BY_MODE[mode]`, so it cannot accidentally show `S4D2` in `IG story`.

## Step 6: Add The Canvas Export Renderer

Create this file:

```txt
src/lib/render-premade-strip.ts
```

Put this in it:

```ts
import type { PremadeSlot, PremadeStrip } from "@/data/premade-strips";
import { createObjectUrl } from "@/lib/object-url";

type RenderPremadeStripInput = {
    strip: PremadeStrip;
    photos: string[];
    mimeType?: "image/png" | "image/jpeg";
    quality?: number;
};

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const drawImageCover = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number,
) => {
    const sourceAspect = image.naturalWidth / image.naturalHeight;
    const targetAspect = width / height;

    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = image.naturalWidth;
    let sourceHeight = image.naturalHeight;

    if (sourceAspect > targetAspect) {
        sourceWidth = image.naturalHeight * targetAspect;
        sourceX = (image.naturalWidth - sourceWidth) / 2;
    } else if (sourceAspect < targetAspect) {
        sourceHeight = image.naturalWidth / targetAspect;
        sourceY = (image.naturalHeight - sourceHeight) / 2;
    }

    ctx.drawImage(
        image,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        x,
        y,
        width,
        height,
    );
};

const createSlotPath = (slot: PremadeSlot) => {
    const path = new Path2D();
    const radius = Math.min(slot.radius ?? 0, slot.width / 2, slot.height / 2);

    if (radius <= 0) {
        path.rect(slot.x, slot.y, slot.width, slot.height);
        return path;
    }

    path.moveTo(slot.x + radius, slot.y);
    path.lineTo(slot.x + slot.width - radius, slot.y);
    path.quadraticCurveTo(slot.x + slot.width, slot.y, slot.x + slot.width, slot.y + radius);
    path.lineTo(slot.x + slot.width, slot.y + slot.height - radius);
    path.quadraticCurveTo(slot.x + slot.width, slot.y + slot.height, slot.x + slot.width - radius, slot.y + slot.height);
    path.lineTo(slot.x + radius, slot.y + slot.height);
    path.quadraticCurveTo(slot.x, slot.y + slot.height, slot.x, slot.y + slot.height - radius);
    path.lineTo(slot.x, slot.y + radius);
    path.quadraticCurveTo(slot.x, slot.y, slot.x + radius, slot.y);
    path.closePath();

    return path;
};

function drawPhotoInSlot(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    slot: PremadeSlot,
) {
    const centerX = slot.x + slot.width / 2;
    const centerY = slot.y + slot.height / 2;
    const rotation = ((slot.rotation ?? 0) * Math.PI) / 180;

    ctx.save();
    if (rotation !== 0) {
        ctx.translate(centerX, centerY);
        ctx.rotate(rotation);
        ctx.translate(-centerX, -centerY);
    }

    ctx.clip(createSlotPath(slot));
    drawImageCover(ctx, image, slot.x, slot.y, slot.width, slot.height);
    ctx.restore();
}

export async function renderPremadeStrip({
    strip,
    photos,
    mimeType = "image/jpeg",
    quality = 0.98,
}: RenderPremadeStripInput) {
    const canvas = document.createElement("canvas");
    canvas.width = strip.width;
    canvas.height = strip.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create premade strip canvas context.");

    ctx.clearRect(0, 0, strip.width, strip.height);

    const [overlayImage, photoImages] = await Promise.all([
        loadImage(strip.exportSrc),
        Promise.all(
            strip.slots.map(async (_slot, index) => {
                const photo = photos[index];
                if (!photo) return null;

                try {
                    return await loadImage(photo);
                } catch {
                    return null;
                }
            }),
        ),
    ]);

    strip.slots.forEach((slot, index) => {
        const photoImage = photoImages[index];
        if (!photoImage) return;

        drawPhotoInSlot(ctx, photoImage, slot);
    });

    ctx.drawImage(overlayImage, 0, 0, strip.width, strip.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (nextBlob) => {
                if (nextBlob) {
                    resolve(nextBlob);
                } else {
                    reject(new Error("Could not export premade strip."));
                }
            },
            mimeType,
            quality,
        );
    });

    return createObjectUrl(blob);
}
```

This renderer must use `strip.exportSrc`, not `strip.previewSrc`.

## Step 7: Rewrite The Premade Edit Page

Edit this file:

```txt
src/components/edit-premade/mobile/page.tsx
```

Replace the old shape-based imports with these:

```tsx
"use client";

import SelectButton from "@/components/ui/select-button";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Preview from "@/components/ui/preview";
import Pagination from "@/components/ui/pagination";
import ActionButton from "@/components/ui/action-button";
import { useRouter } from "next/navigation";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { filterNames } from "@/components/ui/filters";
import { applyImageFilter, waitForNextFrame } from "@/lib/apply-image-filter";
import { revokeObjectUrl } from "@/lib/object-url";
import {
    PREMADE_STRIPS_BY_MODE,
    findPremadeStrip,
    isStripMode,
    type StripMode,
} from "@/data/premade-strips";
import PremadeStripPicker from "@/components/ui/premade-strip-picker";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
```

Inside `MobileEditPremade`, destructure these store values:

```ts
const {
    finalStripConfig,
    numberOfShots,
    originalPhotos,
    filteredPhotos,
    photoSource,
    selectedMode,
    setFilteredPhotos,
    setFinalStripConfig,
} = usePhotoboothSessionStore();
```

Use a separate name for the editor tab so it does not conflict with the strip family:

```ts
const stripMode: StripMode = isStripMode(selectedMode) ? selectedMode : "IG story";
const savedPremadeConfig = finalStripConfig.editorMode === "premade"
    ? finalStripConfig.premadeStrip
    : null;

const initialStrip = findPremadeStrip(
    savedPremadeConfig?.mode === stripMode ? savedPremadeConfig.mode : stripMode,
    savedPremadeConfig?.stripId,
);

const [selectedEditorTab, setSelectedEditorTab] = useState("Pre-made");
const [selectedStripId, setSelectedStripId] = useState(initialStrip?.id ?? "");
const [selectedFilter, setSelectedFilter] = useState(
    finalStripConfig.editorMode === "premade" ? finalStripConfig.selectedFilter : "None",
);
const filterRequestIdRef = useRef(0);

const stripsForMode = PREMADE_STRIPS_BY_MODE[stripMode];
const selectedStrip = useMemo(
    () => stripsForMode.find((strip) => strip.id === selectedStripId) ?? stripsForMode[0] ?? null,
    [selectedStripId, stripsForMode],
);
```

Replace `handleModeChange` with:

```ts
const modeRoutes: Record<string, string> = {
    Minimalist: "/edit-minimalist",
    "Pre-made": "/edit-premade",
    Uploaded: "/edit-uploaded",
};

const handleModeChange = (mode: string) => {
    setSelectedEditorTab(mode);
    router.push(modeRoutes[mode]);
};
```

Add the stale-selection guard:

```ts
useEffect(() => {
    if (!stripsForMode.some((strip) => strip.id === selectedStripId)) {
        setSelectedStripId(stripsForMode[0]?.id ?? "");
    }
}, [selectedStripId, stripsForMode]);
```

Add the filter handler:

```ts
const handleFilterChange = async (filterName: string) => {
    const requestId = filterRequestIdRef.current + 1;
    filterRequestIdRef.current = requestId;
    setSelectedFilter(filterName);
    await waitForNextFrame();

    const nextFilteredPhotos = await Promise.all(
        originalPhotos.map((photoUrl) => {
            if (!photoUrl) return photoUrl;

            return applyImageFilter(photoUrl, filterName);
        }),
    );

    if (requestId !== filterRequestIdRef.current) {
        nextFilteredPhotos.forEach((filteredPhotoUrl, index) => {
            if (filteredPhotoUrl !== originalPhotos[index]) {
                revokeObjectUrl(filteredPhotoUrl);
            }
        });

        return;
    }

    setFilteredPhotos(nextFilteredPhotos);
};
```

Replace `handleNext` with:

```ts
const handleNext = () => {
    if (!selectedStrip) return;

    setFinalStripConfig({
        editorMode: "premade",
        backgroundColor: "#000000",
        borderColor: "#000000",
        borderThickness: 0,
        slotShapes: {},
        selectedFilter,
        customStrip: null,
        premadeStrip: {
            stripId: selectedStrip.id,
            mode: selectedStrip.mode,
        },
    });
};
```

In the JSX:

- Change the top `SelectButton` value to `selectedEditorTab`.
- Replace the `MinimalistEditor` preview with `PremadeStripPreview`.
- Replace the old design `Pagination` with `PremadeStripPicker`.
- Keep the filter `Pagination`, but change its choices to `filterNames` and `onChange` to `handleFilterChange`.

The important JSX section should look like this:

```tsx
<SelectButton
    choices={["Minimalist", "Pre-made", "Uploaded"]}
    title="Select Mode"
    width="w-[calc(360/412*100vw)]"
    height="h-[calc(52/412*100vw)]"
    rounded="rounded-[calc(8/412*100vw)]"
    value={selectedEditorTab}
    onChange={handleModeChange}
/>

<Preview>
    {selectedStrip && (
        <PremadeStripPreview
            strip={selectedStrip}
            photos={filteredPhotos}
        />
    )}
</Preview>

<div className="w-full flex flex-col gap-[calc(24/412*100vw)] items-center justify-center">
    <PremadeStripPicker
        mode={stripMode}
        selectedStripId={selectedStripId}
        onSelectStrip={setSelectedStripId}
    />

    <Pagination
        choices={filterNames}
        title="Filter"
        width="w-[calc(360/412*100vw)]"
        pt="calc(18/412*100vw)"
        pl="calc(18/412*100vw)"
        pr="calc(18/412*100vw)"
        pb="calc(18/412*100vw)"
        rounded="rounded-[calc(8/412*100vw)]"
        columns={3}
        rows={2}
        columnGap="calc(11/412*100vw)"
        rowGap="calc(18/412*100vw)"
        value={selectedFilter}
        onChange={handleFilterChange}
    />
</div>
```

Keep the existing photo guard:

```ts
useEffect(() => {
    const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;

    if (!hasEnoughPhotos) {
        router.replace("/options");
    }
}, [numberOfShots, originalPhotos, router]);
```

## Step 8: Update The Download Page

Edit this file:

```txt
src/components/download/mobile/page.tsx
```

Add these imports:

```ts
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import { findPremadeStrip } from "@/data/premade-strips";
import { renderPremadeStrip } from "@/lib/render-premade-strip";
```

Also destructure `filteredPhotos`:

```ts
const {
    clearCapturedPhotos,
    finalStripConfig,
    filteredPhotos,
    photoSource,
    selectedMode,
    setRetakePhotoIndex,
} = usePhotoboothSessionStore();
```

Find the selected premade strip:

```ts
const selectedPremadeStrip =
    finalStripConfig.editorMode === "premade" && finalStripConfig.premadeStrip
        ? findPremadeStrip(finalStripConfig.premadeStrip.mode, finalStripConfig.premadeStrip.stripId)
        : null;
```

Replace the fixed `STRIP_SIZES` lookup with:

```ts
const stripSize = selectedPremadeStrip
    ? { width: selectedPremadeStrip.width, height: selectedPremadeStrip.height }
    : STRIP_SIZES[selectedMode] ?? STRIP_SIZES["IG story"];
```

Add an effect that generates the real premade download URL from `exportSrc`:

```ts
useEffect(() => {
    if (finalStripConfig.editorMode !== "premade" || !selectedPremadeStrip) return;

    let cancelled = false;

    renderPremadeStrip({
        strip: selectedPremadeStrip,
        photos: filteredPhotos,
        mimeType: "image/jpeg",
        quality: 0.98,
    }).then((nextDownloadUrl) => {
        if (cancelled) {
            revokeObjectUrl(nextDownloadUrl);
            return;
        }

        handleRender(nextDownloadUrl);
    });

    return () => {
        cancelled = true;
    };
}, [filteredPhotos, finalStripConfig.editorMode, handleRender, selectedPremadeStrip]);
```

Then replace the printing preview inside the motion div with a branch:

```tsx
{selectedPremadeStrip ? (
    <PremadeStripPreview
        strip={selectedPremadeStrip}
        photos={filteredPhotos}
        previewWidth={PRINT_PREVIEW_WIDTH}
    />
) : (
    <MinimalistEditor
        backgroundColor={finalStripConfig.backgroundColor}
        borderColor={finalStripConfig.borderColor}
        borderThickness={finalStripConfig.borderThickness}
        slotShapes={finalStripConfig.slotShapes}
        customStrip={finalStripConfig.customStrip}
        previewWidth={PRINT_PREVIEW_WIDTH}
        renderMimeType="image/jpeg"
        renderQuality={0.98}
        onRender={handleRender}
    />
)}
```

Result:

- `/download` visually prints the lightweight `previewSrc` overlay.
- The Download button saves the high-quality render created from `exportSrc`.

## Step 9: Update Other `setFinalStripConfig` Calls

Search:

```bash
rg -n "setFinalStripConfig\\(" src
```

Every non-premade call should include:

```ts
premadeStrip: null,
```

The likely files are:

```txt
src/components/edit-minimalist/mobile/page.tsx
src/components/edit-uploaded/mobile/page.tsx
src/components/save/mobile/page.tsx
src/components/customize/mobile/page.tsx
```

Do not leave any `FinalStripConfig` object without `premadeStrip`, or TypeScript should fail.

## Step 10: Tune Slot Coordinates

The registry starts with placeholder slots. Replace them with real slot coordinates from Figma.

Tune slots per individual design, not per mode. `S4D2`, `S4D3`, and `S4D4` can all be `Standard 4` and still have different cutout positions, sizes, rotations, and corner radii. The mode only tells the app which folder/dimensions/count to expect; the strip entry tells the renderer where that design's photo holes are.

Use export pixels:

```ts
// Standard 3 export size is 1200 x 2800.
{ x: 82, y: 160, width: 1036, height: 740 }
```

Do not use preview pixels:

```ts
// Avoid this.
{ x: "6vw", y: "10vw", width: "80vw", height: "30vw" }
```

If the preview looks right but the download is off, the slot coordinates are probably in preview scale. The same metadata is used for both preview and export, so metadata must be export-scale.

If one design looks correct and another design in the same mode is off, fix only that design's `slots` array.

## Step 11: Build And Verify

Run:

```bash
npm run build
```

Then start the dev server:

```bash
npm run dev
```

Manual checks:

- Choose `IG story`, go through photos, land on `/edit-premade`.
- Confirm the picker only shows `IGD*.webp`.
- Choose `Standard 3`, confirm the picker only shows `S3D*.webp`.
- Choose `Standard 4`, confirm the picker only shows `S4D*.webp`.
- Pick `S4D2`, click Next, and confirm `/download` prints the same visual design.
- Click Download and confirm the saved image uses full export quality, not a tiny preview.
- Confirm Edit returns to `/edit-premade` with the same selected strip.
- Change filter, click Download, and confirm the filtered photos appear in the final render.

## Common Mistakes To Avoid

- Do not use `slotShapes` for premade selection.
- Do not add a `templates` folder.
- Do not render the downloadable file from `previewSrc`.
- Do not show all strips in one flat array.
- Do not hardcode `Standard 4` dimensions for every premade strip.
- Do not reuse the local state name `selectedMode` for the editor tab. The store already has `selectedMode` for `IG story`, `Standard 3`, and `Standard 4`.

## Final Expected Flow

```txt
Landing / mode selection
-> selectedMode is IG story, Standard 3, or Standard 4
-> capture/upload photos
-> /edit-premade
-> PREMADE_STRIPS_BY_MODE[selectedMode] controls the picker
-> selected strip saves to finalStripConfig.premadeStrip
-> /download
-> preview uses strip.previewSrc
-> actual downloaded file uses strip.exportSrc
```

That gives you the lightweight app experience and the real full-quality downloaded output.
