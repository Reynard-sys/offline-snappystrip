# Viewport Modal Inventory

Date: 2026-07-26

The mobile UI is the reference implementation for modal behavior and content. This inventory maps every mobile modal to its tablet and desktop counterpart and identifies the exact files to edit when adjusting each viewport.

## Status legend

- **Complete**: the modal is wired and has explicit UI sizing for that viewport.
- **Wired, shared sizing**: the modal works, but that viewport inherits styling from another breakpoint.
- **Missing**: the mobile modal behavior is not rendered in that viewport.

## Modal catalog

| Modal | Route or trigger | Mobile reference | Tablet counterpart | Desktop counterpart | UI implementation | Parity |
| --- | --- | --- | --- | --- | --- | --- |
| Login / register | Navbar Login action | `src/components/ui/navbar.tsx:507` | `src/components/ui/large-navbar.tsx:185` | `src/components/ui/large-navbar.tsx:185` | `src/components/ui/not-logged-in-modal.tsx:333` | Wired in all three; desktop inherits tablet sizing |
| Confirm log out | Navbar Log out action | `src/components/ui/navbar.tsx:513` | `src/components/ui/large-navbar.tsx:192` | `src/components/ui/large-navbar.tsx:192` | Inline in the corresponding navbar file | Wired in all three; tablet and desktop share mobile-sized UI |
| Upload limit reached | `/custom`, after selecting Upload when the guest/account strip limit is full | `src/components/custom/mobile/page.tsx:101`, render at `:307` | `src/components/custom/tablet/page.tsx:107`, render at `:319` | `src/components/custom/desktop/page.tsx:108`, render at `:315` | `src/components/ui/strip-upload-limit-modal.tsx:47` | Wired in all three; desktop inherits tablet sizing |
| Delete saved strip | `/collection`, Trash button on a saved strip | Shared trigger at `src/components/ui/collection-container.tsx:420`, render at `:569` | Same shared component | Same shared component | `src/components/ui/collection-container.tsx:569` | Complete in all three |
| Border color wheel | `/customize`, Border Settings to Advanced Settings | `src/components/customize/mobile/page.tsx:763`, render at `:770` | `src/components/customize/tablet/page.tsx:759`, render at `:766` | `src/components/customize/desktop/page.tsx:764`, render at `:771` | `src/components/ui/color-wheel.tsx:237` | Complete in all three |
| Strip color wheel | `/edit-minimalist`, Strip Settings to Advanced Settings | `src/components/edit-minimalist/mobile/page.tsx:330`, render at `:337` | `src/components/edit-minimalist/tablet/page.tsx:334`, render at `:340` | `src/components/edit-minimalist/desktop/page.tsx:334`, render at `:340` | `src/components/ui/color-wheel.tsx:237` | Complete in all three |
| Border color wheel | `/edit-minimalist`, Border Settings to Advanced Settings | `src/components/edit-minimalist/mobile/page.tsx:379`, render at `:386` | `src/components/edit-minimalist/tablet/page.tsx:382`, render at `:388` | `src/components/edit-minimalist/desktop/page.tsx:382`, render at `:388` | `src/components/ui/color-wheel.tsx:237` | Complete in all three |
| Choose image or video | `/download`, Download action when a video output is available | Trigger at `src/components/download/mobile/page.tsx:437`, render at `:1106` | `src/components/download/tablet/page.tsx:1108` | `src/components/download/desktop/page.tsx:1123` | Inline in each viewport page | Complete in all three |
| Email limit reached | `/download`, after the strip has been emailed twice | `src/components/download/mobile/page.tsx:1186` | `src/components/download/tablet/page.tsx:1186` | `src/components/download/desktop/page.tsx:1201` | Inline in each viewport page | Complete in all three |
| Save temporarily | `/save`, Save Strip action | Trigger at `src/components/save/mobile/page.tsx:435`, render at `:750` | `src/components/save/tablet/page.tsx:751` | `src/components/save/desktop/page.tsx:765` | Inline in each viewport page | Complete in all three |
| Login / register before account save | `/save`, Save to Account while logged out | Trigger at `src/components/save/mobile/page.tsx:515`, render at `:802` | Trigger at `src/components/save/tablet/page.tsx:515`, render at `:803` | Trigger exists at `src/components/save/desktop/page.tsx:515`, but there is no modal render | `src/components/ui/not-logged-in-modal.tsx:333` | **Missing on desktop** |

## Page-specific login / register modal instances

All of these instances render the shared `NotLoggedInModal`. Adjust the form itself in `src/components/ui/not-logged-in-modal.tsx`; adjust only the trigger or route-specific behavior in the page files below.

| Area | Mobile | Tablet | Desktop | Parity |
| --- | --- | --- | --- | --- |
| Navbar | `src/components/ui/navbar.tsx:507` | `src/components/ui/large-navbar.tsx:185` | `src/components/ui/large-navbar.tsx:185` | Wired in all three |
| `/collection` login card | Trigger `src/components/collection/mobile/page.tsx:384`; render `:406` | Trigger `src/components/collection/tablet/page.tsx:387`; render `:409` | Trigger `src/components/collection/desktop/page.tsx:387`; render `:409` | Wired in all three |
| `/custom` login card | Trigger `src/components/custom/mobile/page.tsx:256`; render `:317` | Trigger `src/components/custom/tablet/page.tsx:268`; render `:329` | Trigger `src/components/custom/desktop/page.tsx:265`; render `:325` | Wired in all three |
| `/custom` upload-limit login handoff | `src/components/custom/mobile/page.tsx:307` | `src/components/custom/tablet/page.tsx:319` | `src/components/custom/desktop/page.tsx:315` | Wired in all three |
| `/edit-uploaded` login card | Trigger `src/components/edit-uploaded/mobile/page.tsx:771`; render `:817` | Trigger `src/components/edit-uploaded/tablet/page.tsx:776`; render `:822` | Trigger `src/components/edit-uploaded/desktop/page.tsx:789`; render `:835` | Wired in all three |
| `/save` account-save action | Trigger `src/components/save/mobile/page.tsx:523`; render `:802` | Trigger `src/components/save/tablet/page.tsx:523`; render `:803` | Trigger `src/components/save/desktop/page.tsx:523`; no render | **Missing on desktop** |

## Where to adjust UI for each viewport

### Shared modal components

| Shared modal | Mobile styling | Tablet styling | Desktop styling | Current status |
| --- | --- | --- | --- | --- |
| Login / register | Base classes in `src/components/ui/not-logged-in-modal.tsx:333` and below | `md:` classes in the same file | No `lg:` modal layout | Mobile and tablet are explicit; desktop inherits tablet sizing |
| Upload limit reached | Base classes in `src/components/ui/strip-upload-limit-modal.tsx:47` and below | `md:` classes in the same file | No `lg:` modal layout | Mobile and tablet are explicit; desktop inherits tablet sizing |
| Color wheel | Base classes in `src/components/ui/color-wheel.tsx:237` and below | `md:` classes in the same file | `lg:` classes in the same file | Explicit sizing for all three |
| Delete saved strip | Base classes in `src/components/ui/collection-container.tsx:570` and below | `md:` classes in the same block | `lg:` classes in the same block | Explicit sizing for all three |

For shared components, keep the behavior in one file and use:

- Base utilities or `calc(.../412*100vw)` for mobile.
- `md:` utilities or `calc(.../834*100vw)` for tablet.
- `lg:` utilities or `calc(.../1440*100vw)` for desktop.

### Viewport-owned modal layouts

These modals are duplicated in separate viewport page files. Make UI changes in the file for the viewport being adjusted.

| Modal | Mobile UI block | Tablet UI block | Desktop UI block |
| --- | --- | --- | --- |
| Download choice | `src/components/download/mobile/page.tsx:1106` | `src/components/download/tablet/page.tsx:1108` | `src/components/download/desktop/page.tsx:1123` |
| Email limit | `src/components/download/mobile/page.tsx:1186` | `src/components/download/tablet/page.tsx:1186` | `src/components/download/desktop/page.tsx:1201` |
| Save temporarily | `src/components/save/mobile/page.tsx:750` | `src/components/save/tablet/page.tsx:751` | `src/components/save/desktop/page.tsx:765` |
| Mobile logout confirmation | `src/components/ui/navbar.tsx:513` | Not used | Not used |
| Large-navbar logout confirmation | Not used | `src/components/ui/large-navbar.tsx:192` | `src/components/ui/large-navbar.tsx:192` |

The tablet and desktop logout confirmation share one block in `large-navbar.tsx`. It currently uses `412px`-based sizing with no `md:` or `lg:` alternatives, so add both breakpoint styles there if the two large viewports need different layouts.

## Parity problems to fix

1. **Desktop `/save` is missing the account-save login/register modal render.**
   - The import, state, and trigger already exist in `src/components/save/desktop/page.tsx`.
   - Mobile renders the modal at `src/components/save/mobile/page.tsx:802`.
   - Tablet renders it at `src/components/save/tablet/page.tsx:803`.
   - Desktop currently ends after the temporary-save modal and never renders `NotLoggedInModal`.

2. **The shared login/register modal has no desktop-specific `lg:` layout.**
   - Edit `src/components/ui/not-logged-in-modal.tsx:333` and its child form classes.
   - Desktop currently inherits the tablet `md:` dimensions.
   - The `mobileOnly` prop is accepted by the component but does not currently change rendering or styling.

3. **The shared upload-limit modal has no desktop-specific `lg:` layout.**
   - Edit `src/components/ui/strip-upload-limit-modal.tsx:47` and below.
   - Desktop currently inherits the tablet `md:` dimensions.

4. **The large-navbar logout modal does not yet have separate tablet and desktop sizing.**
   - Edit `src/components/ui/large-navbar.tsx:192` and below.
   - Its current modal uses mobile `412px`-based calculations for both tablet and desktop.

## Items intentionally not counted as modals

- The mobile navigation drawer and its backdrop in `src/components/ui/navbar.tsx`.
- The camera selector dropdown in `src/components/ui/camera-option.tsx`.
- Customization accordions and the landing-page FAQ accordions.
- The fixed Download printing curtain, which is an animation layer rather than a dialog.
- Loading/status screens used by route guards.
