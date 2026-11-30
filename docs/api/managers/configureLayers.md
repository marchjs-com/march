`configureLayers` sets two behaviours of the layer manager: whether Escape closes the top layer, and whether the page
keeps its width when scroll is locked. The manager (`layer`) is one view over everything that floats above the page:
dialogs, drawers, popovers, toasts. It knows which layer is on top, which are modal, in what order Escape closes them,
and it locks page scroll while a modal layer is open.

## When to use

- You handle Escape yourself and do not want the manager to close layers: `escape: false`.
- The page shifts sideways when a dialog opens and your layout already reserves the scrollbar space: set
  `keepGutter: false`.
- For everything else (`layer.open()`, `layer.stack()`, `layer.lockScroll()`) no configuration is needed.

## How it works

`configureLayers(config)` merges the options and disposes the live manager: the Escape listener is removed, every layer
opened through `layer.open()` is closed and the scroll lock is released. The next use creates a new instance. `layer`
forwards to the current instance, so the imported object stays valid. Configure at start-up.

With `escape: true` a capture-phase `keydown` listener closes the top layer that has an `onEscape` handler (layers
opened by other components such as a dialog handle their own Escape). One press closes one layer. Layers of the
`toast`, `fx` and `drag` kinds never take Escape.

## Parameters

- `config.escape` — `true` (default): Escape closes the top escapable layer. `false`: no listener; you can still call
  `layer.escape()` yourself.
- `config.keepGutter` — `true` (default): while scroll is locked, the width of the removed scrollbar is added as
  `padding-inline-end` on `<html>` so the page does not jump. `false`: no padding.

## Returns

Nothing (`void`).

## Example

```ts
import { configureLayers, layer } from "march/managers";

// Our shell closes layers from its own key handler
configureLayers({ escape: false });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") layer.escape(); });
```

## Common mistakes

- Reconfiguring while layers are open: they are closed with the old instance.
- Expecting `escape: false` to stop a Dialog from closing on Escape: a dialog has its own listener.
