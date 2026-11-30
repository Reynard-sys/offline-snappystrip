# Bug Report: Uploaded Strip Design Blank on Download Page

## Summary

Users who upload a custom strip design can see it perfectly in the **edit-uploaded** preview, but when they navigate to the **download page**, the strip renders as a **blank white rectangle** with their photos floating without the uploaded design behind them.

---

## Symptoms

| Step | What the user sees |
|------|--------------------|
| Upload strip design on `/create` | ✅ Design visible |
| Customize on `/customize` | ✅ Design visible in preview |
| Preview on `/edit-uploaded` | ✅ Design visible behind photo slots |
| Navigate to `/download` | ❌ **Blank white strip** — photos visible, but uploaded design background is gone |
| Downloaded image file | ❌ Same — white background, no uploaded design |

---

## Root Cause

The uploaded strip design image is stored as a **blob URL** (`blob:http://...`) which becomes **invalid after a page navigation** in Next.js.

### How the blob URL is created

In [`src/components/create/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/create/mobile/page.tsx#L55-L66):

```ts
const handleUploadPhoto = async (file: File) => {
    // ...
    const url = URL.createObjectURL(uploadFile);  // ← blob URL created here
    setCreateDesignPhotoUrl(url);
};
```

### How the blob URL is saved into `finalStripConfig`

In [`src/components/customize/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/customize/mobile/page.tsx#L463-L496), the `handleNext` function copies `createDesign.photoUrl` (the blob URL) directly into `finalStripConfig.customStrip.stripPhotoUrl`:

```ts
customStrip: {
    stripPhotoUrl: createDesign.photoUrl,  // ← blob URL stored here
    // ...
},
```

### How the blob URL fails on the download page

In [`src/components/ui/minimalistEditor.tsx`](file:///c:/Users/reyna/snapstrip/src/components/ui/minimalistEditor.tsx#L621-L646), the `drawStrip()` function tries to load the strip image:

```ts
const [customStripImage, images] = await Promise.all([
    customStrip?.stripPhotoUrl
        ? getPhotoImage(customStrip.stripPhotoUrl).catch(() => null)  // ← silently fails!
        : Promise.resolve(null),
    // ...
]);

// When customStripImage is null (blob URL revoked), falls through to white fill:
if (customStrip && customStripImage) {
    drawCustomStripBackground(ctx, customStripImage, customStrip, ...);
} else {
    ctx.fillStyle = backgroundColor;        // ← "#FFFFFF" = white
    ctx.fillRect(0, 0, stripSpec.width, stripSpec.height);
}
```

### Why blob URLs fail

Blob URLs are tied to the **document lifecycle**. In Next.js with client-side navigation, blob URLs created in one route component may be revoked or become inaccessible when:

1. The `setCreateDesignPhotoUrl` setter explicitly revokes old blob URLs when a new one is set (see [`photobooth-session-store.tsx` L278-L283](file:///c:/Users/reyna/snapstrip/src/stores/photobooth-session-store.tsx#L278-L283))
2. The `/create` page's `useEffect` cleanup calls `clearCreateDesign()` which can trigger revocation
3. The browser garbage collects the underlying `Blob` object after the File reference is lost
4. Page reloads or hard navigations (blob URLs are **not persisted** across page loads)

The `.catch(() => null)` on line 624 of `minimalistEditor.tsx` **silently swallows the error**, making this a silent failure — no error message is shown to the user, the strip just appears white.

---

## Affected Code Paths

### All viewport sizes are affected

The same pattern exists in all three download page variants:

| File | Line |
|------|------|
| [`download/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/download/mobile/page.tsx#L924-L943) | L937: `customStrip={finalStripConfig.customStrip}` |
| [`download/tablet/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/download/tablet/page.tsx) | Same pattern |
| [`download/desktop/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/download/desktop/page.tsx) | Same pattern |

### The MinimalistEditor canvas rendering

[`minimalistEditor.tsx`](file:///c:/Users/reyna/snapstrip/src/components/ui/minimalistEditor.tsx#L621-L646) — the `drawStrip()` async function at L621-L646 is where the actual rendering failure occurs.

### The image loading function

[`minimalistEditor.tsx` L121-L133](file:///c:/Users/reyna/snapstrip/src/components/ui/minimalistEditor.tsx#L121-L133) — `loadImage()` does handle `crossOrigin` for HTTPS URLs but does **not** have any fallback for revoked blob URLs.

---

## Why it Works in Edit-Uploaded Preview

The [`edit-uploaded/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/edit-uploaded/mobile/page.tsx) `SavedUploadedStripPreview` component at L237-L374 renders the strip using an `<img>` tag with the `stripPhotoUrl` directly:

```tsx
<img
    src={customStrip.stripPhotoUrl}
    alt="Selected saved strip preview"
    // ...
/>
```

This works because:
- The blob URL is still valid at this point (same browsing session, no revocation yet)
- The `<img>` tag just needs a valid URL — it doesn't draw to canvas
- The page navigation from `/edit-uploaded` → `/download` is where the blob URL **can** become invalid

---

## Data Flow Diagram

```
/create                     /customize                   /edit-uploaded              /download
┌──────────────┐           ┌─────────────────┐          ┌───────────────┐          ┌──────────────┐
│ User uploads │           │ handleNext()    │          │ Preview with  │          │ MinimalistEd │
│ strip PNG    │           │ saves blob URL  │          │ <img> tag     │          │ drawStrip()  │
│              │──blob──→  │ into finalStrip │──blob──→ │ blob:// works │──blob──→ │ loadImage()  │
│ createObject │  URL      │ Config.custom   │  URL     │ ✅ visible    │  URL     │ .catch(null) │
│ URL()        │           │ Strip.stripUrl  │          │               │          │ ❌ WHITE!    │
└──────────────┘           └─────────────────┘          └───────────────┘          └──────────────┘
                                                                                         │
                                                                          blob URL revoked/invalid
                                                                          falls through to white fill
```

---

## Suggested Fixes

### Option A: Convert blob URL to Data URL before saving (Recommended)

In the customize page's `handleNext()`, convert the blob URL to a base64 data URL before saving it into `finalStripConfig`. Data URLs are self-contained and survive navigation.

```ts
// In customize/mobile/page.tsx handleNext()
const stripPhotoUrl = createDesign.photoUrl;
let persistableUrl = stripPhotoUrl;

if (stripPhotoUrl?.startsWith("blob:")) {
    const response = await fetch(stripPhotoUrl);
    const blob = await response.blob();
    persistableUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

setFinalStripConfig({
    // ...
    customStrip: {
        stripPhotoUrl: persistableUrl,  // ← now a data: URL that survives navigation
        // ...
    },
});
```

**Pros:** Simplest fix, self-contained, no backend changes needed.
**Cons:** Data URLs are ~33% larger than binary; very large images could hit Zustand/memory limits.

---

### Option B: Convert blob URL to a compressed data URL

Same as Option A but compress the image first (already done partially in the save flow — see [`save/mobile/page.tsx` L68-L103](file:///c:/Users/reyna/snapstrip/src/components/save/mobile/page.tsx#L68-L103) `compactCustomStripImage()`):

```ts
// Resize to fit within strip dimensions and convert to WebP
const canvas = document.createElement("canvas");
canvas.width = stripWidth;
canvas.height = stripHeight;
// draw with cover...
const compressedDataUrl = canvas.toDataURL("image/webp", 0.82);
```

**Pros:** Smaller memory footprint, already a proven pattern in the codebase.
**Cons:** Slightly more complex.

---

### Option C: Store the original File object in Zustand

Instead of a blob URL, store the raw `File` / `Blob` object and create fresh blob URLs on demand.

**Pros:** No URL lifecycle issues.
**Cons:** Bigger refactor, File objects aren't serializable for persistence.

---

### Additional Fix: Add error visibility

Regardless of which option is chosen, the silent `.catch(() => null)` in `minimalistEditor.tsx` L624 should at least log a warning:

```ts
? getPhotoImage(customStrip.stripPhotoUrl).catch((error) => {
    console.warn("[MinimalistEditor] Failed to load custom strip image:", error);
    return null;
})
```

---

## Reproduction Steps

1. Go to `/create-mode` and select "Upload your design"
2. Upload any PNG strip design on `/create`
3. Customize frame positions on `/customize` and click **Next**
4. Take or upload photos
5. On `/edit-uploaded`, verify the strip design is visible ✅
6. Click **Next** to go to `/download`
7. **Observe:** Strip is blank white, only photos are visible ❌

---

## Affected Files (in fix priority order)

1. [`src/components/customize/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/customize/mobile/page.tsx#L463-L496) — `handleNext()` saves blob URL
2. [`src/components/customize/tablet/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/customize/tablet/page.tsx) — same pattern
3. [`src/components/customize/desktop/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/customize/desktop/page.tsx) — same pattern
4. [`src/components/ui/minimalistEditor.tsx`](file:///c:/Users/reyna/snapstrip/src/components/ui/minimalistEditor.tsx#L621-L646) — silent error swallowing
5. [`src/components/create/mobile/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/create/mobile/page.tsx#L55-L66) — blob URL creation (alternative fix location)
6. [`src/components/create/tablet/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/create/tablet/page.tsx) — same
7. [`src/components/create/desktop/page.tsx`](file:///c:/Users/reyna/snapstrip/src/components/create/desktop/page.tsx) — same
