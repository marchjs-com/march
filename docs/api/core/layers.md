`layers()` returns the list of **layers currently open**: the dialogs, drawers, popovers, menus, tooltips, toasts and
other overlays drawn above the page, from the bottom of the stack to the top. It is a reactive read-only view, meant for
tests and developer tools ("is a dialog open?", a layer inspector).

## When to use

- A test asserts "after clicking, exactly one `dialog` layer is open".
- A devtools panel or debug overlay lists open overlays.
- Reacting to the stack in an effect (an effect that reads `layers()` re-runs on every open and close).
- To open or close a layer yourself: use a component (`Dialog`, `Popover`, `<Portal layer="dialog">`) or `openLayer()`.
  `layers()` only reads.

## How it works

Overlays in March do not each pick their own `z-index`. They all go into **one stack**: the last opened is on top, and
`restack()` gives each layer its position. Two bands sit above the rest: toasts, and effects/drag layers. A *modal* layer
(`dialog`, `drawer`, `palette`, `lightbox`) makes the page and layers below it `inert` (not clickable, not focusable) while
it is open; non-modal ones (`popover`, `menu`, `tooltip`) leave the page interactive.

`layers()` returns a **copy** of that stack: an array of `{ kind, el }`, bottom first.

- `kind` — one of `"popover" | "menu" | "tooltip" | "dialog" | "drawer" | "palette" | "lightbox" | "toast" | "fx" | "drag"`.
- `el` — the layer's wrapper element (`div.m-layer`, `data-layer` set to the kind), living inside a `div.m-layers` root in
  the page (or in an `<OverlayScope>`).

It is **reactive**: reading it inside an effect or a binding subscribes to open/close changes, because a counter signal is
bumped on every change. Mutating the returned array does nothing to the stack.

## Returns

`readonly { kind: LayerKind; el: HTMLElement }[]`, bottom to top.

## Example

```tsx
import { layers, effect } from "march";

// a tiny "layer inspector": re-runs whenever a layer opens or closes
effect(() => {
  const open = layers().map((l) => l.kind);
  console.log("open layers:", open.join(" > ") || "none");
});

// in a test
test("opens a confirm dialog", () => {
  click(deleteButton);
  const top = layers().at(-1);
  expect(top?.kind).toBe("dialog");
});
```

## Common mistakes

- Treating the array as live: it is a snapshot; call `layers()` again, or read it inside an effect.
- Using `el` to close a layer: remove it through its owner (the component's open prop, or the function `openLayer` returned).
- Expecting inline, non-portal content to appear: only content in a layer (`<Portal layer>`, dialogs, menus…) is listed.
