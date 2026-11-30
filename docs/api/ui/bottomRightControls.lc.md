`bottomRightControls()` returns the element of the bottom-end page corner: bottom right in a left-to-right page,
bottom left in a right-to-left one. It is `cornerControls("bottom-end")`. The first call creates the corner in a page
layer if nobody created or rendered it yet; every later call returns the same element while it is in the document.

Not to be confused with `BottomRightControls` (capital B), the component that renders this corner inside your tree.

## When to use

Only when you need the corner element itself: to measure it, to check what it contains, or in a test. To put a control
in the corner use `addBottomRightControl(node, order)`, which keeps the stacking order and removes the control with its
component.

## Returns

The corner `HTMLElement` (`.m-corner.m-corner-bottom-end`, `role="group"`, `aria-label` "Page controls" translated).
It is fixed to the viewport, hidden while empty and when printing; its controls are stacked in a column with the
lowest `order` at the bottom.

## Example

```tsx
import { bottomRightControls, addBottomRightControl, Button } from "march/ui";

function ChatButton(props: { open: () => void }) {
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Chat</Button>, 10);
  // the corner element: e.g. how many controls are stacked there now
  console.log(bottomRightControls().children.length);
  return null;
}

// in a test: the control is inside the corner element, and off() takes it out
const btn = document.createElement("button");
const off = addBottomRightControl(btn);
console.assert(btn.parentElement === bottomRightControls());
off();
```

## Common mistakes

- Keeping the element after a `BottomRightControls` component renders: that component replaces the corner element,
  so call `bottomRightControls()` again.
- Appending to it directly: the node gets no order and no cleanup; use `addBottomRightControl`.
