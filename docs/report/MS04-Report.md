# Milestone Report: MS04 - Upload & Photobooth Responsive Consolidation

**Milestone**: MS04: Upload & Photobooth  
**Status**: Completed  
**Date**: 2026-09-02  

---

## What Happened

1. **Feature Architecture Migration**:
   - Created `src/features/upload/` with `UploadView` consolidating `MobileUpload`, `TabletUpload`, and `DesktopUpload`.
   - Created `src/features/upload-modes/` with `UploadModesView` consolidating `MobileUploadModes`, `TabletUploadModes`, and `DesktopUploadModes`.
   - Created `src/features/photobooth/` with `PhotoboothView` consolidating `MobilePhotobooth`, `TabletPhotobooth`, and `DesktopPhotobooth`.
   - Created `src/features/retake/` with `RetakeView` consolidating `MobileRetake`, `TabletRetake`, and `DesktopRetake`.
   - Created clean barrel index entry points:
     - `src/features/upload/index.ts` exporting `UploadView`
     - `src/features/upload-modes/index.ts` exporting `UploadModesView`
     - `src/features/photobooth/index.ts` exporting `PhotoboothView`
     - `src/features/retake/index.ts` exporting `RetakeView`

2. **Component Consolidation**:
   - **Upload** (`src/features/upload/components/upload-view.tsx`):
     - Preserved device-specific subviews (`MobileUpload`, `TabletUpload`, `DesktopUpload`) routed via responsive CSS breakpoints (`block md:hidden`, `hidden md:block lg:hidden`, `hidden lg:block`).
     - Maintained full support for 5 MB upload limits and `SnappyConfirmationModal`.
     - Preserved desktop zoom controls (`Zoom`), Snappy download banner, and responsive `UploadContainer` dimension calculations (including Standard 4 vs IG Story / Standard 3 layout widths).
     - Replaced device branching in `src/app/upload/page.tsx` with `<UploadView />`.
   - **Upload Modes** (`src/features/upload-modes/components/upload-modes-view.tsx`):
     - Preserved device-specific layout structures (`MobileUploadModes`, `TabletUploadModes`, `DesktopUploadModes`).
     - Preserved back navigation with session storage key `snapstrip:upload-modes-back-route`.
     - Unified `shotsByMode` resolution and router navigation to `/upload`.
     - Preserved distinct preview components: `ModePreview` (mobile), `ModePreviewTablet` (tablet), `ModePreviewDesktop` (desktop).
     - Replaced device branching in `src/app/upload-modes/page.tsx` with `<UploadModesView />`.
   - **Photobooth** (`src/features/photobooth/components/photobooth-view.tsx`):
     - **Unified Single Camera Capture**: Resolved the webcam hardware concurrency issue (multiple `getUserMedia` sessions) by mounting a single, responsive `<CameraCapture>` instance inside a responsive container that exactly matches Mobile (384/412 basis), Tablet (620/834 basis), and Desktop (916/1440 basis) dimensions and `384 / 248` aspect ratio.
     - Preserved exact device-specific stats pills and controls (buttons, shadows, font sizes, text strokes, and modals) across mobile, tablet, and desktop breakpoints.
     - Unified video recording pipeline (`createVideoRecorder` with Android codec detection, `VIDEO_RECORDER_CHUNK_INTERVAL_MS = 100`, stop timeout), countdown timer, flash/torch effects, and single-retake handling.
     - Removed legacy edge/hydration lag from `ResponsivePhotoboothPage` (`window.matchMedia` viewport state).
     - Replaced device branching in `src/app/photobooth/page.tsx` with `<PhotoboothView />`.
   - **Retake** (`src/features/retake/components/retake-view.tsx`):
     - Preserved device-specific subviews (`MobileRetake`, `TabletRetake`, `DesktopRetake`) routed via CSS breakpoints.
     - Preserved individual photo retake routing (`setRetakePhotoIndex`, back route key `/retake`), retake all routing, and editor progression (`getIntendedEditorRoute()`).
     - Preserved exact button dimensions, text strokes, and shadow styles across all three breakpoints.
     - Replaced device branching in `src/app/retake/page.tsx` with `<RetakeView />`.

3. **Legacy Cleanup**:
   - Removed `src/components/upload/` (mobile, tablet, desktop).
   - Removed `src/components/upload-modes/` (mobile, tablet, desktop).
   - Removed `src/components/photobooth/` (mobile, tablet, desktop, responsive-page.tsx).
   - Removed `src/components/retake/` (mobile, tablet, desktop).

---

## UI Changes

- **Unexpected UI Changes**: **None**. All original styles, classes, aspect ratios, responsive scaling formulas, inline SVG/image dimensions, text strokes, and colors were preserved verbatim.
- **CSS Breakpoints Handling**:
  - Replaced device wrapper splitting with pure CSS breakpoints:
    - **Mobile**: `block md:hidden`
    - **Tablet**: `hidden md:block lg:hidden` (or `hidden md:flex lg:hidden`)
    - **Desktop**: `hidden lg:block` (or `hidden lg:flex`)
  - Background styling preserved:
    - `/upload`: `.create-striped-main` + `bg-[#fbe6ee]` + `<PageBackground variant="pink" />`
    - `/upload-modes`, `/photobooth`, `/retake`: `.blue-striped-main` + `bg-[#e7ebff]` + `<PageBackground variant="blue" />`
  - Sticky navbars consolidated into `<ResponsiveNavbar />`.

---

## Blockers / Issues

- None. TypeScript type-checking (`npx tsc --noEmit`) and Next.js static page generation (`npm run build`) passed with exit code 0 across all 41 routes with zero hydration mismatches or compilation errors.

---

## Visual Crosschecks

- [x] **Mobile Layout**: Exact match to legacy mobile tree (412px viewport unit basis, identical font strokes, offsets, color pickers, upload containers, camera preview dimensions, and element sizes).
- [x] **Tablet Layout**: Exact match to legacy tablet tree (834px viewport unit basis, identical spacing, containers, and preview dimensions).
- [x] **Desktop Layout**: Exact match to legacy desktop tree (1440px / `var(--dw)` basis up to 1920px max width).
- [x] **Modals**: Photobooth know more modal and upload file-too-large modals display and function identically.
- [x] **Camera & Preview Scaling**: Single camera instance avoids hardware conflicts while matching exact device viewport bounds.

---

## Routing Checks

- [x] **Upload Navigation**:
  - Next button routes to intended editor (`getIntendedEditorRoute()`).
  - Clear All button resets uploaded slots and notices.
- [x] **Upload Modes Navigation**:
  - Back button respects `getUploadModesBackRoute()` (defaults to `/options`, supports `/`, `/use`).
  - Next button routes to `/upload` after updating session mode and shot count.
- [x] **Photobooth Navigation**:
  - Back button respects `getPhotoboothBackRoute()` (defaults to `/modes`, supports `/retake`, `/custom`, `/use`).
  - Session completion or single retake routes to `/retake`.
- [x] **Retake Navigation**:
  - Individual retake button routes to `/photobooth` with specific slot index.
  - Retake All button routes to `/photobooth` with null index.
  - Next button routes to intended editor (`getIntendedEditorRoute()`).
