# Tablet back-navigation audit

Date: 2026-07-23

## Required tablet UI checks

- Check every tablet UI for mobile sizing expressions matching `calc(<px>/412*100vw)`.
- Check every tablet UI for `sm:` responsive utilities.
- When a tablet UI renders the standard `DefaultButton` labeled **Back**, make its `Link` `href` identical to the corresponding mobile UI, including dynamic route expressions.

## Back-link results

| UI | Mobile back `href` | Tablet back `href` | Result |
| --- | --- | --- | --- |
| Collection | `/custom` | `/custom` | Matched after update |
| Create | `/create-mode` | `/create-mode` | Matched after update |
| Create Mode | `/custom` | `/custom` | Matched after update |
| Custom | `/options` | `/options` | Already matched |
| Customize | `backRoute` | `backRoute` | Matched after update |
| Modes | `/options` | `/options` | Already matched |
| Options | `/` | `/` | Already matched |
| Photobooth | `backRoute` | `backRoute` | Already matched |
| Save | `/customize` | `/customize` | Matched after update |
| Upload Modes | `backRoute` | `backRoute` | Already matched |
| Use | `/` | `/` | Already matched |

The dynamic Customize route resolves to `/collection` when customization was opened from Collection and `/create` otherwise. The dynamic Photobooth and Upload Modes routes use the same validated session-storage route logic in both responsive variants.

## Tablet sizing and breakpoint findings

The tablet source audit found two remaining `/412` expressions:

- `src/components/upload-modes/tablet/page.tsx`: a vertical gap uses `calc(20/412*100vw)`.
- `src/components/edit-uploaded/tablet/page.tsx`: the `--preview-mobile` custom property uses `calc(.../412*100vw)`.

The tablet source audit found seven `sm:` utilities:

- `src/components/collection/tablet/page.tsx`: two responsive border-width utilities.
- `src/components/create-mode/tablet/page.tsx`: one responsive outline-width utility.
- `src/components/custom/tablet/page.tsx`: two responsive outline-width utilities.
- `src/components/photobooth/tablet/page.tsx`: one responsive outline-width utility.
- `src/components/save/tablet/page.tsx`: one responsive border-width utility.

These sizing and breakpoint findings are logged for follow-up and were not changed as part of the back-navigation update.
