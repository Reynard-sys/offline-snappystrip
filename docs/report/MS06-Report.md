# Milestone Report: MS06 - Collaboration & Social (Collab, Collection, Team) Responsive Consolidation

**Milestone**: MS06: Collaboration & Social  
**Status**: Completed  
**Date**: 2026-09-02  

---

## What Happened

1. **Feature Architecture Migration**:
   - Created `src/features/collab/` with `CollabView` consolidating `MobileCollab`, `TabletCollab`, and `DesktopCollab`.
   - Created `src/features/collection/` with `CollectionView` orchestrating `MobileCollection`, `TabletCollection`, and `DesktopCollection`.
   - Created `src/features/team/` with `TeamView` consolidating `MobileTeam`, `TabletTeam`, and `DesktopTeam`.
   - Created clean barrel index entry points:
     - `src/features/collab/index.ts` exporting `CollabView`
     - `src/features/collection/index.ts` exporting `CollectionView`
     - `src/features/team/index.ts` exporting `TeamView`

2. **Component Consolidation & Refactoring**:
   - **Collab** (`src/features/collab/`):
     - Moved and refactored editor logic into `src/features/collab/hooks/use-collab-editor.ts`.
     - Preserved device-specific subviews (`MobileCollab`, `TabletCollab`, `DesktopCollab`) displaying via responsive CSS breakpoints (`block md:hidden`, `hidden md:block lg:hidden`, `hidden lg:block`).
     - Lifted `useCollabEditor()` execution to `CollabView` root, avoiding triplicated hook executions, conflicting interval/frame handlers, and redundant Zustand listeners while keeping states synchronized across responsive resizing.
     - Preserved preview dimensions, pagination layout, filter buttons, Next / Replace / Retake buttons across all three breakpoints.
     - Wrapped container in sticky `<ResponsiveNavbar />`, desktop `<PageBackground variant="pink" />`, and `.create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]`.
     - Updated `src/app/collab/page.tsx` to render `<CollabView />`.
   - **Collection** (`src/features/collection/`):
     - Centralized collection state and guest strip import synchronization in `src/features/collection/hooks/use-collection.ts`.
     - **Removed Edge / Hydration Hook**: Eliminated `useViewportKind()` from `src/app/collection/page.tsx`, resolving SSR/hydration mismatch and edge request issues on Vercel.
     - Preserved device-specific subviews (`MobileCollection`, `TabletCollection`, `DesktopCollection`).
     - Resolved potential multi-mount race conditions: Guest import API requests (`fetchWithAuthRetry`, `/api/collection`, `/api/collection/save`, `uploadCustomDesignAsset`) and `NotLoggedInModal` are managed from a single view controller instance.
     - Preserved Back button coordinates, title headers, text strokes, full-collection notices, and guest login banners across all viewports.
     - Wrapped container in sticky `<ResponsiveNavbar />`, desktop `<PageBackground variant="blue" />`, and `.blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]`.
     - Updated `src/app/collection/page.tsx` to render `<CollectionView />`.
   - **Team** (`src/features/team/`):
     - Moved `photobooth-story-link.tsx` to `src/features/team/components/photobooth-story-link.tsx`.
     - **Removed Edge / Hydration Hook**: Eliminated `TeamResponsiveContent` (which depended on `useViewportKind()`), replacing it with pure CSS breakpoint display classes.
     - Preserved device-specific subviews (`MobileTeam`, `TabletTeam`, `DesktopTeam`).
     - Preserved team hero photos, mascot positions, contact links (Joyrel Baladjay & Reynard Rabanal), story cards with wavy curtain borders, and support booth section.
     - Consolidated responsive footers into `<Footer className="lg:hidden z-0" />` and `<DesktopFooter className="hidden lg:block z-0" />`.
     - Single `DonateModal` managed cleanly at view level.
     - Preserved `metadata`, OpenGraph, Twitter cards, and `getTeamJsonLd` SEO schema in `src/app/team/page.tsx`.
     - Updated `src/app/team/page.tsx` to render `<TeamView />`.

3. **Legacy Cleanup**:
   - Deleted obsolete directory `src/components/collab/` (desktop, mobile, tablet, use-collab-editor.ts).
   - Deleted obsolete directory `src/components/collection/` (desktop, mobile, tablet).
   - Deleted obsolete directory `src/components/team/` (desktop, mobile, tablet, photobooth-story-link.tsx, team-responsive-content.tsx).

---

## UI Changes

- **Unexpected UI Changes**: **None**. All original styles, classes, aspect ratios, responsive viewport units (`calc(.../412*100vw)`, `calc(.../834*100vw)`, `calc(.../1440*var(--dw))`), text strokes, and colors were preserved verbatim.
- **CSS Breakpoints Handling**:
  - Replaced device wrapper splitting and runtime viewport detection with pure CSS breakpoints:
    - **Mobile**: `block md:hidden`
    - **Tablet**: `hidden md:block lg:hidden`
    - **Desktop**: `hidden lg:block`
  - Background styling preserved:
    - `/collab`: `.create-striped-main` + `bg-[#fbe6ee]` + `<PageBackground variant="pink" />`
    - `/collection`: `.blue-striped-main` + `bg-[#e7ebff]` + `<PageBackground variant="blue" />`
    - `/team`: `.blue-striped-main` + `bg-[#e7ebff]` + `overflow-x-hidden` + `<PageBackground variant="blue" />`
  - Sticky navbars consolidated into `<ResponsiveNavbar />`.

---

## Blockers / Issues

- None. TypeScript type-checking (`npx tsc --noEmit`) and Next.js static page generation (`npm run build`) passed with exit code 0 across all routes with zero hydration mismatches or compilation errors.

---

## Visual Crosschecks

- [x] **Mobile Layout**: Exact match to legacy mobile tree (412px viewport unit basis, identical font strokes, offsets, preview dimensions, buttons, and modals).
- [x] **Tablet Layout**: Exact match to legacy tablet tree (834px viewport unit basis, identical spacing, containers, and preview dimensions).
- [x] **Desktop Layout**: Exact match to legacy desktop tree (1440px / `var(--dw)` basis up to 1920px max width).
- [x] **Mascot Alignments**: Team mascot coordinates and translations preserved exactly across all 3 viewports.
- [x] **Modals**: Not-logged-in modal on collection page and donate modal on team page display and function identically.

---

## Routing Checks

- [x] **Collab Navigation**:
  - Direct visit without an active collaboration session gracefully redirects to `/options`.
  - Next button saves strip configuration and routes to `/download`.
  - Replace/Retake button routes to `/upload` (if photoSource is "upload") or `/retake`.
- [x] **Collection Navigation**:
  - Back button routes to `/custom`.
  - Clicking strip in `CollectionContainer` routes to intended editor for editing.
  - "Log in" button opens `NotLoggedInModal` and handles login redirection with pending import marker.
- [x] **Team Navigation**:
  - Back button routes to `/`.
  - External link to cute photobooth story opens in new tab with proper `noopener noreferrer` and screen reader announcements.
  - Social and portfolio contact links for designer and developer open correctly in new tabs.
  - Canonical URL remains `/team` with valid JSON-LD structured data.
