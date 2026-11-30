# Edit Minimalist Accordion Lag QA

Date: 2026-07-06
Scope: mobile `/edit-minimalist` accordion responsiveness only. This started as an observation and fix plan; the first round of fixes has now been implemented.

## Implementation Update

Implemented in `src/components/ui/customization.tsx`:

- Removed the `grid-template-rows` accordion animation.
- Closed accordion bodies no longer stay mounted as active layout content.
- Opening/closing body mount work is deferred to `requestAnimationFrame`, so the tap frame can paint before heavier controls are inserted or removed.
- Added `contain: layout paint` around rendered accordion bodies.

Post-fix throttled mobile timing at 4x CPU:

- First measured tap improved from about `211ms` to first animation frame with a `~202ms` long task, to about `29ms` with no long task.
- Later taps stayed around `12-16ms` to first animation frame, with no long tasks.

## What I Observed

- Tested `/edit-minimalist` at a mobile viewport of `412 x 915`.
- On normal desktop-speed headless Chromium, accordion clicks painted quickly, around `2-10ms` to the next two animation frames.
- With 4x CPU throttling to approximate a slower phone, the first measured accordion click showed a `~205ms` long task and took `~211ms` to reach the first animation frame.
- Later accordion clicks under throttling were much better, usually around `10-23ms` to the first two frames, but the visible animation still takes about `300ms`.
- The document height changes during accordion toggles:
  - `Strip Settings`: about `+91px`
  - `Border Settings`: about `+76px`
  - `Frame Shape`: about `-167px`
- The preview canvas did not appear to redraw because of accordion toggles. The lag is probably not primarily from `MinimalistEditor` canvas export/draw work.

## Likely Causes

### 1. The accordion animates layout, not just pixels

`src/components/ui/customization.tsx` animates:

- `grid-template-rows`
- `opacity`

The `grid-template-rows` transition changes document layout during the animation. On mobile, that means the browser has to repeatedly recalculate layout and paint surrounding content while the accordion opens/closes. This is more expensive than compositor-only animation like `transform` or `opacity`.

### 2. Closed accordion content stays mounted

The accordion hides content with `grid-rows-[0fr] opacity-0`, but children remain mounted in the DOM.

That means the hidden sections still contain controls such as:

- sliders with `next/image` thumbs
- pagination/radio button grids
- color preset buttons
- advanced setting buttons

The snapshot still saw content text/buttons from closed accordions, confirming this is hidden rather than unmounted. This increases layout and style work when the parent page updates.

### 3. Accordion state lives high in `MobileEditMinimalist`

`openCustomization` lives in `src/components/edit-minimalist/mobile/page.tsx`. Toggling it rerenders the whole mobile edit component tree, including the preview area and all customization controls.

The canvas draw effect does not appear to rerun from accordion-only toggles, but React still has to re-render a fairly large client tree before the browser starts the accordion animation.

### 4. First interaction can pay deferred work

The first throttled accordion click was much slower than subsequent clicks. That suggests some deferred work is being paid on first interaction, likely a mix of initial image decode/layout work, dev-mode overhead, and first full style/layout calculation for the hidden controls.

This may feel worse on real phones, especially immediately after route load.

## Recommended Fixes

### Priority 1: Do not keep closed accordion bodies mounted

Status: implemented.

Change `Customization` so closed sections do not render their children, or unmount after a close animation completes.

Simple fastest version:

```tsx
{isOpen && (
  <div>
    {children}
  </div>
)}
```

If the close animation must remain, keep local `shouldRender` state:

- render children immediately when opening
- start close animation when closing
- remove children after the transition ends

This should reduce DOM size and avoid hidden slider/pagination controls participating in layout work.

### Priority 2: Avoid animating `grid-template-rows` on mobile

Status: implemented.

For the mobile path, prefer one of these:

- instant height change plus a short `opacity/translateY` content animation
- no open/close height animation, only rotate the chevron
- a measured-height animation only for the currently open body, with `overflow-hidden` and strict containment

The most performant option is to skip height animation on mobile. It may feel less fancy, but it will feel more responsive.

### Priority 3: Isolate accordion state from the whole editor page

Split the customization controls into a memoized child component so changing `openCustomization` does not rerender the preview/canvas tree.

Example direction:

- keep `MinimalistEditor`/`Preview` outside the subtree that owns accordion open state
- move accordion open state into a `MinimalistControls` component
- memoize stable sections where possible

### Priority 4: Add containment to accordion bodies

Status: implemented.

For accordion content wrappers, test:

```css
contain: layout paint;
content-visibility: auto;
```

This can reduce the amount of layout/paint work the browser has to consider. It is not a substitute for unmounting closed sections, but it can help.

## Suggested Fix Order

1. Update `Customization` to conditionally render children only while open.
2. Remove or simplify the `grid-template-rows` transition on mobile.
3. Move accordion open state into a smaller controls component so the preview tree does not rerender on every accordion toggle.
4. Retest on a real phone or with Chrome CPU throttling.

## Quick Validation Target

After fixes, a throttled mobile click should:

- reach the first animation frame in under `50ms`
- avoid long tasks over `50ms`
- keep the page from recalculating hidden accordion content
