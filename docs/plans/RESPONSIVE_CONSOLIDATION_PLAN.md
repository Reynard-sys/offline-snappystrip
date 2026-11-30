# Responsive Architecture Consolidation Plan

## Objective
Consolidate the 3 device-specific working trees (mobile, tablet, desktop) into a single unified responsive structure to resolve Vercel Edge request issues. The architecture will follow a feature-based structure similar to "glassfit", while **STRICTLY** preserving all existing frontend dimensions, values, and routing.

## AI Agent Instructions (AGENTS.md Scope)
This plan is the **ONLY** active scope. Agents must strictly adhere to the milestones below and crosscheck instructions. Do not deviate, do not change dimensions, and do not change routing.

## Proposed Architecture
We will migrate from device-based component routing:
`src/components/[feature]/[device]/[component]`
To a feature-based architecture:
`src/features/[feature]/components/[component].tsx`

### Technical Approach
1. **Combine Markup**: Merge Mobile, Tablet, and Desktop component return statements into a single file.
2. **CSS Breakpoints**: Use Tailwind CSS to control visibility and styles without relying on edge-side or JS-based viewport detection:
   - Mobile: `block md:hidden` (Default mobile styles)
   - Tablet: `hidden md:block lg:hidden` (Tablet styles prefixed with `md:`)
   - Desktop: `hidden lg:block` (Desktop styles prefixed with `lg:`)
3. **Remove Edge Logic**: Remove `useViewportKind()` and `*ResponsiveContent` wrapper components that were causing Vercel edge/hydration issues.

---

## Milestones & Crosscheck List

The following milestones are broken down per page/feature. For every page completed, you must crosscheck the following:
- [ ] **Mobile Layout**: Dimensions and styling match the original mobile tree exactly.
- [ ] **Tablet Layout**: Dimensions and styling match the original tablet tree exactly.
- [ ] **Desktop Layout**: Dimensions and styling match the original desktop tree exactly.
- [ ] **Routing**: Page routes, `href` links, and navigation behavior remain 100% unchanged.

### 1. Landing Page
- Consolidate Hero, About, Create Your Way, Upload, Download, Gallery, FAQ, and Contacts.
- Migrate to `src/features/landing/components/...`

### 2. Creation Flow
- **Create**: Consolidate `src/components/create/...` to `src/features/create/...`
- **Create Mode**: Consolidate `src/components/create-mode/...` to `src/features/create-mode/...`
- **Options**: Consolidate `src/components/options/...` to `src/features/options/...`

### 3. Editor & Customization
- **Customize**: Consolidate `src/components/customize/...` to `src/features/customize/...`
- **Custom**: Consolidate `src/components/custom/...` to `src/features/custom/...`
- **Edit Minimalist**: Consolidate `src/components/edit-minimalist/...` to `src/features/edit-minimalist/...`
- **Edit Premade**: Consolidate `src/components/edit-premade/...` to `src/features/edit-premade/...`
- **Edit Uploaded**: Consolidate `src/components/edit-uploaded/...` to `src/features/edit-uploaded/...`

### 4. Upload & Photobooth
- **Upload**: Consolidate `src/components/upload/...`
- **Upload Modes**: Consolidate `src/components/upload-modes/...`
- **Photobooth**: Consolidate `src/components/photobooth/...`
- **Retake**: Consolidate `src/components/retake/...`

### 5. Post-Creation (Final & Save)
- **Final**: Consolidate `src/components/final/...`
- **Save**: Consolidate `src/components/save/...`
- **Download**: Consolidate `src/components/download/...`

### 6. Collaboration & Social
- **Collab**: Consolidate `src/components/collab/...`
- **Collection**: Consolidate `src/components/collection/...`
- **Team**: Consolidate `src/components/team/...`

### 7. Miscellaneous
- **QR**: Consolidate `src/components/qr/...`
- **D (Shared Links)**: Consolidate `src/components/d/...`
- **Use**: Consolidate `src/components/use/...`
- **Modes**: Consolidate `src/components/modes/...`
