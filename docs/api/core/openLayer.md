`openLayer(kind, node)` is the imperative way to show something in March's **layer stack**: you pass a DOM node, it
draws it above the page and returns a `close()` function. `<Portal layer="…">` is this function wrapped as a component;
Dialog, Menu, Popover, Tooltip, toasts and the command palette all sit in the same stack, so they order and block each
other consistently.

## When to use

- You hold a node you built yourself (not JSX in a component) and need it above the page: a toast from a service
  function, a drag preview, a lightbox opened from an event handler.
- Code that is not a component, so there is no owner to hang a `<Portal>` on. (Then you are also responsible for calling
  `close`.)
- Inside components use `<Portal layer="dialog">`: it closes itself when the component goes away.
- For ready-made dialogs and menus, use the components.

## How it works

Each call creates a layer: a fixed full-viewport element (`.m-layer`, `data-layer="kind"`) holding your node inside a
`.m-portal` box that gives pointer events back; the layer itself lets clicks pass through to the page. Layers are appended
to a layer root (`.m-layers`) in `<body>` (or in the full-screen element, when one is active, or in an `<OverlayScope>` you
pass as `scope`). Then the stack is re-ordered:

- `z-index` follows the opening order, so the last opened is on top. `toast` sits in a higher band, and `fx` and `drag`
  higher still, so toasts and effects always appear above dialogs.
- If any open layer is **modal** (`dialog`, `drawer`, `palette`, `lightbox`), everything outside the topmost modal in the same
  scope gets the `inert` attribute and layers under it too (toasts and effects excepted), so they cannot be clicked or
  focused. When the modal closes, `inert` is removed.

The returned `close()` removes the layer and recalculates the stack. It is safe to call twice. `openLayer` does not
dispose anything you built inside the node: do that yourself (or build it inside a `createRoot` and dispose it in
`close`).

## Parameters

- `kind` (`"popover" | "menu" | "tooltip" | "dialog" | "drawer" | "palette" | "lightbox" | "toast" | "fx" | "drag"`): decides
  the band and whether the layer is modal.
- `node` (`Node`): what to show. A `.m-portal` box (what `Portal` makes) is used as is; any other node is wrapped.
- `scope` (`HTMLElement | null`, optional): an `<OverlayScope>` element to open inside; omit it for the page.

## Returns

`() => void`: closes the layer.

## Example

```tsx
import { openLayer } from "march";

// a toast from plain code: no component, so we close it ourselves
export function toast(message: string): void {
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.textContent = message;
  const close = openLayer("toast", el);
  setTimeout(close, 3000);
}

toast("Saved");
```

## Common mistakes

- Never calling `close`: the layer stays (and a modal keeps the page inert).
- Opening a `dialog` without a way to dismiss it or manage focus: the page is blocked. Use the Dialog component.
- Building the node with JSX outside any component or root: nothing owns its bindings, so nothing disposes them and
  context from a component is not available; use `<Portal>` in a component, or build it inside `createRoot`.
