`BottomRightControls` is the bottom-end corner of the page, the spot most page-wide controls want: a back-to-top
button, a chat launcher, a "Send feedback" pill. It is exactly `CornerControls` with `corner="bottom-end"`; the name
exists because "bottom right" is how people think of that spot. "End" is logical: the corner is on the right in a
left-to-right page and on the left when the page is right-to-left (`dir="rtl"`).

Controls in a corner do not position themselves. They are added to the corner (`addBottomRightControl(node, order)`)
and the corner stacks them in a column, the lowest `order` nearest the bottom edge, with a gap between them and a
margin that respects the phone's safe area. `ScrollToTop` already puts itself here, so your own controls line up with
it instead of covering it.

## When to use

- Usually you do not render it: the corner is created on the first `addBottomRightControl` / `addCornerControl` call.
- Render `<BottomRightControls />` when the corner element should live inside your tree (to inherit an `m:theme` or
  `m:color` scope) or needs its own accessible `label` or a `class`.
- Another corner: `CornerControls` with `corner="top-end"` and so on.
- Inside a `Layout`: its `corners` prop or `useLayout().add("bottom-end", node)`.

## How it works

It renders `<div class="m-corner m-corner-bottom-end" data-corner="bottom-end" role="group">`, fixed to the viewport
above the content and below dialogs. If the bottom-end corner had already been created (in a page layer, by an earlier
`addBottomRightControl`), its controls move into this element and the old one is removed. When the component is
cleaned up it unregisters; a later add creates a new corner. The corner lets clicks pass through its empty area, is not
drawn while empty, and is hidden when printing. Full details: `CornerControls`.

## Props

- `label` — the accessible name of the group (string or accessor). Default "Page controls", translated. Live.
- `class` — extra classes on the corner element. Live.

## Example

```tsx
import { BottomRightControls, addBottomRightControl, ScrollToTop, Button } from "march/ui";

function FeedbackPill(props: { open: () => void }) {
  // order 10 sits above the back-to-top button (order 0), whatever runs first
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Feedback</Button>, 10);
  return null;
}

function Shell(props: { children: unknown; openFeedback: () => void }) {
  return <div m:theme="night">
    {/* the corner is rendered inside the night theme, so its controls are drawn in it too */}
    <BottomRightControls label="Page tools" />
    <ScrollToTop threshold={600} />
    <FeedbackPill open={props.openFeedback} />
    {props.children}
  </div>;
}
```

## Accessibility and keyboard

The corner is a named `role="group"`, so screen readers announce "Page controls" (or your `label`) when focus enters
it. Tab reaches its controls in DOM order; the corner adds no keys of its own.

## Common mistakes

- Rendering `BottomRightControls` twice: the second one takes the controls and removes the first element.
- Giving a control its own `position: fixed` plus `bottom` / `right`: it leaves the stack and overlaps the others.
- Passing `corner`: this component ignores it (the type does not have it); use `CornerControls` for other corners.
