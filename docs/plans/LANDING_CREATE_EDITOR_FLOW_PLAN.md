# Landing Create Editor Flow Implementation Plan

## Goal

Let the landing page "Create it your way" cards choose the eventual editor:

- `Minimal strips` -> `/edit-minimalist`
- `Pre-made strips` -> `/edit-premade`
- `Custom strips` -> `/edit-uploaded`

But keep the normal photo source flow first:

```txt
landing create card
-> /use or /options
-> /modes or /upload-modes
-> /photobooth or /upload
-> /retake when using camera
-> intended edit page
```

The key idea is: the landing card should store the user's intended editor, then the photo/upload completion step should route to that editor.

## Why Not Route Directly From Landing To Edit Pages?

The edit pages need photos in the session store:

- `/edit-minimalist` needs `originalPhotos` / `filteredPhotos`
- `/edit-premade` needs photos plus a selected premade strip
- `/edit-uploaded` needs photos plus a selected uploaded/custom strip setup

If the user taps a landing card before taking or uploading photos, a direct route to an edit page can produce an empty editor. So the landing page should choose intent, not skip setup.

## Step 1: Define A Shared Intended Editor Type

Create a small helper file:

```txt
src/lib/intended-editor.ts
```

Suggested contents:

```ts
export type IntendedEditor = "minimalist" | "premade" | "uploaded";

export const INTENDED_EDITOR_STORAGE_KEY = "snapstrip:intended-editor";

export const editorRoutes: Record<IntendedEditor, string> = {
  minimalist: "/edit-minimalist",
  premade: "/edit-premade",
  uploaded: "/edit-uploaded",
};

export const defaultEditor: IntendedEditor = "minimalist";

export function isIntendedEditor(value: string | null): value is IntendedEditor {
  return value === "minimalist" || value === "premade" || value === "uploaded";
}

export function getIntendedEditor(): IntendedEditor {
  if (typeof window === "undefined") return defaultEditor;

  const value = window.sessionStorage.getItem(INTENDED_EDITOR_STORAGE_KEY);

  return isIntendedEditor(value) ? value : defaultEditor;
}

export function getIntendedEditorRoute() {
  return editorRoutes[getIntendedEditor()];
}

export function setIntendedEditor(editor: IntendedEditor) {
  window.sessionStorage.setItem(INTENDED_EDITOR_STORAGE_KEY, editor);
}

export function clearIntendedEditor() {
  window.sessionStorage.removeItem(INTENDED_EDITOR_STORAGE_KEY);
}
```

Why use a helper:

- Avoids repeating string literals in several components.
- Keeps fallback behavior consistent.
- Makes it easy to change storage from `sessionStorage` to Zustand later.

## Step 2: Add Editor Intent To Landing Create Cards

Update:

```txt
src/components/landing/data/page.tsx
```

Add an `editor` field to each create card:

```ts
export const createCards = [
  {
    image: "/ui/simple-snappy.png",
    alt: "Minimalist Photostrips Snappy Icon",
    title: "Keep it simple",
    description: "Choose your desired color for\nyour minimal strips!",
    button: "Minimal strips",
    editor: "minimalist",
  },
  {
    image: "/ui/niche-snappy.png",
    alt: "Pre-made Photostrips Snappy Icon",
    title: "Choose your niche",
    description: "Choose among pre-made\nstrips for you!",
    button: "Pre-made strips",
    editor: "premade",
  },
  {
    image: "/ui/custom-snappy.png",
    alt: "Customized Photostrips Snappy Icon",
    title: "Customize your strips",
    description: "Upload your own strip\ndesigns!",
    button: "Custom strips",
    editor: "uploaded",
  },
];
```

Recommended TypeScript type:

```ts
import type { IntendedEditor } from "@/lib/intended-editor";

type CreateCard = {
  image: string;
  alt: string;
  title: string;
  description: string;
  button: string;
  editor: IntendedEditor;
};
```

## Step 3: Make Landing Buttons Store Intent

Update:

```txt
src/components/landing/mobile/create/page.tsx
```

Current issue:

- The buttons render visually, but they do not navigate or store a destination.
- The local `createRoutes` object is not being used.

Recommended behavior:

- Wrap each `DefaultButton` in a real button or `Link`.
- On click, call `setIntendedEditor(card.editor)`.
- Route to `/use` or `/options`, depending on which flow you decide is canonical.

If `/use` is the new clean flow:

```ts
const handleCreateCardClick = (editor: IntendedEditor) => {
  setIntendedEditor(editor);
  router.push("/use");
};
```

If `/options` is still the real hub because it includes `Custom Layout`, use:

```ts
router.push("/options");
```

Recommendation:

- Use `/use` if you want this flow to be only `Take a Photo` vs `Upload Images`.
- Use `/options` if users still need the third `Custom Layout` path.

## Step 4: Make `/use` Preserve Intent

Update:

```txt
src/components/use/mobile/page.tsx
```

No major logic is needed here if the intent is already stored by the landing card.

Keep the current routes:

```txt
/use -> /modes
/use -> /upload-modes
```

The intent stays in `sessionStorage` while the user chooses photo source and layout.

Optional fallback:

- If a user opens `/use` directly, there may be no intent.
- That is fine because `getIntendedEditor()` will default to `minimalist`.

## Step 5: Keep `/modes` And `/upload-modes` Focused On Session Setup

Update only if needed:

```txt
src/components/modes/mobile/page.tsx
src/components/upload-modes/mobile/page.tsx
```

These pages should not decide the final editor. They should only set:

- `timer`
- `numberOfShots`
- `selectedMode`
- `videoEnabled`

Current routes are fine:

```txt
/modes -> /photobooth
/upload-modes -> /upload
```

The intended editor remains stored until photos are ready.

## Step 6: Route From Upload To Intended Editor

Update:

```txt
src/components/upload/mobile/page.tsx
```

Current behavior:

```ts
onClick={() => router.push("/edit-minimalist")}
```

Replace it with:

```ts
onClick={() => router.push(getIntendedEditorRoute())}
```

This makes uploaded-photo flow work like:

```txt
landing card selects premade
-> /use
-> /upload-modes
-> /upload
-> /edit-premade
```

Important:

- Do not clear the intended editor here before routing.
- Keeping it until the editor saves helps if the user goes back and forth.

## Step 7: Route From Retake To Intended Editor

Update:

```txt
src/components/retake/mobile/page.tsx
```

Current behavior:

```ts
onClick={() => router.push("/edit-minimalist")}
```

Replace it with:

```ts
onClick={() => router.push(getIntendedEditorRoute())}
```

This makes camera flow work like:

```txt
landing card selects premade
-> /use
-> /modes
-> /photobooth
-> /retake
-> /edit-premade
```

Retake-all behavior should not clear the intended editor, because the user is still in the same creation flow.

## Step 8: Decide When To Clear Intended Editor

Recommended clearing points:

- After final download completes.
- When user starts a totally new flow from the landing page.
- When user explicitly clears or resets the entire session.

Do not clear intent:

- On `/retake`
- On `/upload`
- When changing between editor tabs
- When retaking one photo

This allows the flow to remain stable if the user backs up and edits photos again.

## Step 9: Add Editor Guardrails

Each edit page should handle missing photos gracefully.

For these files:

```txt
src/components/edit-minimalist/mobile/page.tsx
src/components/edit-premade/mobile/page.tsx
src/components/edit-uploaded/mobile/page.tsx
```

Add a guard:

```ts
useEffect(() => {
  if (originalPhotos.length === 0) {
    router.replace("/use");
  }
}, [originalPhotos.length, router]);
```

Optional stronger check:

```ts
const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;
```

This protects direct URL visits and refresh-like cases where session state is empty.

## Step 10: Keep Editor Switching Behavior Separate

Inside the edit pages, users can still switch between:

```txt
Minimalist
Pre-made
Uploaded
```

That should continue to use the existing route switcher:

```ts
const modeRoutes = {
  Minimalist: "/edit-minimalist",
  "Pre-made": "/edit-premade",
  Uploaded: "/edit-uploaded",
};
```

This is different from the landing intent:

- Landing intent decides the first editor after photo setup.
- Editor switcher lets the user change their mind after photos exist.

## Step 11: Test Cases

Manual test checklist:

- Tap `Minimal strips` on landing, take camera photos, press `Next` on retake, lands on `/edit-minimalist`.
- Tap `Pre-made strips` on landing, take camera photos, press `Next` on retake, lands on `/edit-premade`.
- Tap `Custom strips` on landing, take camera photos, press `Next` on retake, lands on `/edit-uploaded`.
- Tap `Minimal strips` on landing, upload photos, press `Next` on upload, lands on `/edit-minimalist`.
- Tap `Pre-made strips` on landing, upload photos, press `Next` on upload, lands on `/edit-premade`.
- Tap `Custom strips` on landing, upload photos, press `Next` on upload, lands on `/edit-uploaded`.
- Open `/use` directly, complete a flow, defaults to `/edit-minimalist`.
- Retake one photo from `/retake`, return to `/retake`, then `Next` still routes to the intended editor.
- Use editor switcher after landing on one editor and confirm it still works.

## Recommended Implementation Order

1. Add `src/lib/intended-editor.ts`.
2. Add `editor` values to `createCards`.
3. Update landing create card buttons to store intent and route to `/use` or `/options`.
4. Replace hard-coded `/edit-minimalist` in upload with `getIntendedEditorRoute()`.
5. Replace hard-coded `/edit-minimalist` in retake with `getIntendedEditorRoute()`.
6. Add missing-photo guards to edit pages.
7. Run `npm run build`.
8. Test the six main paths: three card intents times two photo sources.

## My Recommendation

Use `sessionStorage` first. It fits this flow because the user's intended editor is temporary, per-browser-tab state. If this later needs to persist across refreshes, accounts, or shared sessions, then promote it into Zustand or a persistent store.

Keep the flow mental model simple:

```txt
Landing card chooses the editing destination.
Use/options chooses the photo source.
Modes/upload-modes chooses the strip format.
Retake/upload sends the user to the chosen editor.
```
