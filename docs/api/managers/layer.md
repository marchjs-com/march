`layer` is the app's view of everything that floats above the page: dialogs, drawers, popovers, menus, toasts. March draws
them in a layer stack (one container per kind, ordered from bottom to top); `layer` lets you open your own layers in it,
ask what is open and on top, close the top one with Escape, and lock the page scroll while a modal is shown. Because
every overlay goes through the same stack, Escape closes one layer at a time and the scrollbar is locked once, not once
per dialog.

## When to use

- A custom floating panel that should stack correctly with the built-in overlays: `layer.open("popover", node, { ... })`.
- Asking "is a modal open?" (to pause shortcuts, videos, polling): `layer.modal()`. `hotkeys` does this itself.
- Locking page scroll for your own full-screen UI: `layer.lockScroll()`; it is counted.
- To open a standard dialog or drawer use the components `Dialog` / `Drawer`; they register themselves here.

## How it works

`layer` forwards to one instance of the layer manager, created on first use. The instance adds one capturing `keydown`
listener on `document` for Escape (turn off with `configureLayers({ escape: false })`).

- `open(kind, node, opts)` mounts `node` in the stack's container for that kind and returns a handle
  `{ el, kind, close(), isTop(), index() }`. Inside a component the layer is closed with the component. The kinds are those
  of the portal stack; modal kinds (`dialog`, `drawer`, `palette`, `lightbox`) lock the page scroll by default
  (`lockScroll: false` to avoid it) and make the page below inert.
- **Escape.** It closes the top layer that has an `onEscape`. If `onEscape` returns `false` the layer stays and the key
  goes on. One press closes one layer. Toast, `fx` and `drag` layers are "banded": they never take Escape and never count
  as the top. A layer opened elsewhere (a `Dialog`) handles its own Escape.
- **Scroll lock.** `lockScroll()` returns an unlock function; locks are counted and the page scrolls again after the last
  unlock. While locked, `<html>` gets `overflow: hidden`, `data-m-scroll-locked`, and (`keepGutter`, default on) padding for
  the scrollbar width so the page does not shift.
- **Reading.** `stack()` (all open layers, bottom to top, with `kind`, `el`, `label`, `escapable`, `modal`, `index`),
  `top()`, `modal()` and `scrollLocked()` are reactive. `escape()` closes the top escapable layer as Escape would and
  returns whether one closed.

## Example

```tsx
import { layer } from "march/managers";

export function openQuickMenu(anchor: HTMLElement): void {
  const node = document.createElement("div");
  node.className = "quick-menu";
  node.textContent = "Quick actions";

  const handle = layer.open("popover", node, {
    label: "quick-menu",       // shows in devtools and layer.stack()
    onEscape: () => handle.close(),
  });
  anchor.addEventListener("blur", () => handle.close(), { once: true });
}

// anywhere: pause polling while a modal is open
const paused = () => layer.modal();
```

## Common mistakes

- Forgetting to call `handle.close()` when the layer is opened outside a component; the layer and its scroll lock stay.
- Expecting Escape to close a layer that has no `onEscape`: it is skipped.
- Locking scroll twice and unlocking once: locks are counted, so call each unlock function exactly once.
