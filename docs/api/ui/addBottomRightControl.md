`addBottomRightControl(node, order?)` puts a control into the bottom-end page corner (bottom right in a left-to-right
page, bottom left in a right-to-left one) and returns `off()`. It is `addCornerControl("bottom-end", node, order)`
under a name that says where the control goes. The corner stacks its controls in a column with a gap, so a chat button,
a feedback pill and the back-to-top button sit one above the other instead of on top of each other.

## Parameters

- `node` — the element to place (for example a `<Button>` from JSX). It is moved into the corner.
- `order` — default `0`. Lower is nearer the bottom edge; equal orders keep the order they were added in. `ScrollToTop`
  uses this function with its own `order` prop (default `0`), so give your controls a higher number to sit above it.

## Returns

`off()`, which removes the node. Inside a component it also runs when the component is cleaned up; outside one, call
it yourself.

## Example

```tsx
import { addBottomRightControl, Button } from "march/ui";

function FeedbackPill(props: { open: () => void }) {
  // sits above the back-to-top button; leaves when FeedbackPill is unmounted
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Feedback</Button>, 10);
  return null;
}
```

## Common mistakes

- Positioning the node yourself with `position: fixed`: it then leaves the stack.
- Expecting `order` to be read again later: it is stored when the node is added; call `off()` and add it again to
  move it.
- For any other corner use `addCornerControl(corner, node, order)`.
