# Tablet Modal Inventory

This inventory covers routes that currently render a tablet UI (`md` only). Modal layouts intentionally retain their mobile sizing for now so tablet responsiveness can be added later with `md:` classes.

## Wired now

| Tablet area | Modal | Mobile reference | Status |
| --- | --- | --- | --- |
| Shared large navbar | Log in / register | `src/components/ui/navbar.tsx` and `src/components/ui/not-logged-in-modal.tsx` | Wired to the large-navbar Login button. |
| Shared large navbar | Confirm log out | `src/components/ui/navbar.tsx` | Wired when the authenticated user selects Log out. |
| `/edit-uploaded` | Log in / register | `src/components/edit-uploaded/mobile/page.tsx` | The trigger and state already existed; the shared modal can now render at `md`. |
| `/edit-minimalist` | Strip color picker | `src/components/edit-minimalist/mobile/page.tsx` | Already wired before this pass. |
| `/edit-minimalist` | Border color picker | `src/components/edit-minimalist/mobile/page.tsx` | Already wired before this pass. |
| `/download` | Choose image or video download | `src/components/download/mobile/page.tsx` | Wired to the existing tablet download state and handlers. |
| `/download` | Email-send limit | `src/components/download/mobile/page.tsx` | Wired to the existing tablet email-limit checks. |

## Deferred because the route has no tablet UI yet

| Mobile area | Modal |
| --- | --- |
| `/collection` | Log in / register |
| `/custom` | Log in / register |
| `/customize` | Border color picker |
| `/save` | Temporary-save notice and log in / register |

These should be ported when their tablet pages are introduced; wiring them now would not make them reachable in the current tablet flow.

## Responsiveness follow-up

- The ported authentication, logout, download-choice, and email-limit modals still use the mobile `412px`-based `vw` calculations.
- Add tablet dimensions with `md:` utilities without changing the modal state or event wiring.
- Keep the tablet range capped before `lg` if desktop should receive a separate layout.
