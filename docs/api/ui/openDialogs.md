`openDialogs()` returns how many dialog frames are open right now: every `<Dialog>`, `<Drawer>` and every dialog
opened with `openDialog()`, `openDrawer()`, `confirm()`, `prompt()` or `askReason()`, modal or not. Popovers, menus,
tooltips and toasts are not counted.

## When to use

- A global keyboard shortcut that must not fire while a dialog is open (for example `/` focusing the page search
  while the person types in a prompt).
- A guard before navigation or before showing another dialog automatically ("show the What's new dialog only if
  nothing else is open").
- Tests that check that a flow left no dialog behind.

## How it works

It reads the length of the shared stack the dialog frames register on while they are open. The stack is a plain
array, **not a signal**: calling `openDialogs()` gives the count at that moment, and a JSX binding or an effect that
reads it does not update when a dialog opens or closes. Call it inside event handlers and checks, not in a binding.

## Returns

`number`: `0` when no dialog is open.

## Example

```tsx
import { openDialogs } from "march/ui";

// a page-wide shortcut that stays quiet while any dialog is open
function installSearchShortcut(focusSearch: () => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "/" || openDialogs() > 0) return;
    e.preventDefault();
    focusSearch();
  };
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}
```

## Common mistakes

- Writing `<If when={openDialogs() > 0}>`: it is evaluated once and never changes. Keep your own signal if the UI must
  react to dialogs.
- Using it to find out whether *your* dialog is open: keep that in your own `open` signal or in the pending promise.
