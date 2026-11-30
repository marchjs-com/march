`addCornerControl(corner, node, order?)` puts a page-wide control (a chat button, a feedback pill, a status badge) into
one of the four fixed page corners and returns a function that takes it out again. The corner does the positioning:
it stacks its controls in a column, keeps a gap between them and a margin from the screen edge and safe areas, so two
controls never cover each other. Without it each control would need its own `position: fixed` and its own offsets.

## When to use

Use it for anything that should float over every page in a fixed spot. For the bottom-end corner there is the shortcut
`addBottomRightControl(node, order)`. Inside a `Layout`, `useLayout().add(corner, node, order)` calls this function
for corner names. A short-lived message is a `toast`, not a corner control.

## Parameters

- `corner` — `"top-start"`, `"top-end"`, `"bottom-start"` or `"bottom-end"` (`start` / `end` follow the writing
  direction, so `end` is the right side in LTR and the left side in RTL). See `CORNERS`.
- `node` — the DOM node to place: a `<Button>` you created in JSX, any element. It is moved, not copied; adding the same
  node again moves it to its new place.
- `order` — a number, default `0`. Lower means nearer the corner's edge (the bottom in bottom corners, the top in top
  corners). Equal orders keep the order in which they were added. `ScrollToTop` uses `0` unless you give it an `order`.

## Returns

`off()`: removes the node from the corner (safe to call twice). When `addCornerControl` runs inside a component (or any
reactive owner), `off` is also registered as that owner's cleanup, so the control leaves when the component does.

## How it works

`cornerControls(corner)` gives the corner element, creating it in a page layer on first use (or using the one you
rendered with `CornerControls`). The node is inserted before the first child whose order is greater than its own.

## Example

```tsx
import { addCornerControl, Button } from "march/ui";

function SupportChat(props: { open: () => void }) {
  // added while SupportChat lives, removed automatically when it is unmounted
  addCornerControl("bottom-end", <Button shape="pill" variant="primary" on:click={props.open}>Help</Button>, 10);
  return null;
}

// outside a component there is no owner: keep off() and call it yourself
const off = addCornerControl("top-end", document.createTextNode("Beta"), 0);
off();
```

## Common mistakes

- Calling it at module level and never calling `off()`: nothing cleans it up.
- Calling it again every time a signal changes (inside an effect) instead of once: put it in a component that lives as
  long as the control should.
