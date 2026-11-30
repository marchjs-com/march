`CornerControls` is one of the four fixed corners of the page that page-wide controls live in: a back-to-top button,
a chat bubble, a "Send feedback" button, an "offline" badge. Without it each of those would pick its own
`position: fixed; bottom: 16px; right: 16px` and they would end up on top of each other. With corners, a control does
not position itself at all: it is added to a corner, and the corner stacks its controls in a column, in a stable
order, with a gap between them, away from the screen edge and the phone's safe areas.

The four corners are `top-start`, `top-end`, `bottom-start` and `bottom-end`. They are logical: in a left-to-right
page `end` is the right side, in a right-to-left page (`dir="rtl"`) it is the left side, so the same code works in
Arabic or Hebrew.

## When to use

- You usually do **not** need to render `CornerControls`: `addCornerControl(corner, node)` creates the corner on first
  use. Render it when you want the corner element to sit inside your own tree (so it inherits an `m:theme` /
  `m:color` scope), or to give it its own accessible `label` or `class`.
- For the bottom-end corner, `BottomRightControls` is the same component with `corner` fixed.
- Inside a `Layout`, use its `corners` prop (`corners={{ "top-end": <Status /> }}`) or `useLayout().add(corner, node)`:
  both end up in these same corners and leave with the layout.
- A message that appears and disappears by itself (saved, failed): `toast`, not a corner control.
- A control that belongs to one panel or card, not to the whole page: place it in that panel with normal layout.

## How it works

March keeps one element per corner in a module-level registry. `CornerControls` creates the corner element and
registers it as the corner. If that corner was only made by an earlier `addCornerControl` (no component rendered it), the controls of that
element are **moved** into the new one and it is removed, so nothing added earlier is lost. If it was another rendered
`CornerControls`, that one is left as it is, keeps its own controls and gives the corner to the new one for controls added
from now on. When the component is cleaned up it hands the corner back (to the earlier rendered one, if it is still in the
page); otherwise the next `addCornerControl` for that corner creates a fresh one in a page layer again.

The element is `<div class="m-corner m-corner-<corner>" data-corner="<corner>" role="group" aria-label="…">`. Its CSS
makes it `position: fixed` at the sticky z-index (above content, below dialogs), with a gap of at least
`--m-space-4` from the edges, or the device's safe-area inset when that is larger. The corner itself ignores pointer
events, so the empty space around controls does not block clicks on the page; its direct children receive them again.
An empty corner is not drawn (`:empty { display: none }`) and all corners are hidden when printing.

Controls stack in a column. In the bottom corners the first control (the lowest `order`) sits at the bottom, nearest
the edge; in the top corners it sits at the top. Controls are aligned to the corner's side.

## Props

- `corner` — which corner this element is: `"bottom-end"` (default), `"bottom-start"`, `"top-start"` or `"top-end"`.
  Read once.
- `label` — the accessible name of the group, a string or an accessor. Default: "Page controls", translated with the
  app's locale. Live.
- `class` — extra classes on the corner element, next to `.m-corner` and `.m-corner-<corner>`. Live.

There are no events; the controls inside handle their own.

## Example

```tsx
import { If } from "march";
import { CornerControls, addCornerControl, Badge, Button } from "march/ui";

function OfflineBadge() {
  // joins the top-end corner while this component lives, and leaves with it
  addCornerControl("top-end", <Badge tone="danger" variant="solid">Offline</Badge>);
  return null;
}

function ChatLauncher(props: { open: () => void }) {
  // order 10: above lower orders (a back-to-top button at 0 stays nearest the bottom edge)
  addCornerControl("bottom-end", <Button shape="pill" variant="primary" on:click={props.open}>Chat with us</Button>, 10);
  return null;
}

function App(props: { online: () => boolean; openChat: () => void }) {
  return <main m:color="brand-blue">
    {/* rendered here, so the corner and its controls are inside the brand-blue colour scope */}
    <CornerControls corner="bottom-end" label="Help and support" />
    <ChatLauncher open={props.openChat} />
    {/* the badge exists only while offline: the If branch owns OfflineBadge, its cleanup removes the badge */}
    <If when={!props.online()}><OfflineBadge /></If>
  </main>;
}
```

## Accessibility and keyboard

Each corner is a `role="group"` with an accessible name, so a screen reader announces "Page controls" (or your
`label`) when focus enters it. The corner adds no keyboard handling: Tab reaches the controls in their DOM order.
While a modal dialog is open the corners are inert together with the rest of the page.

## Common mistakes

- Rendering two `CornerControls` for the same corner: both stay, but new controls go into the second one while it is
  there, so they split between two places. Render at most one per corner.
- Expecting `corner` to change later: it is read once. Render another `CornerControls` in a keyed branch instead.
- Giving controls their own `position: fixed`: they then leave the column and overlap again. Let the corner place them.
- Putting page content that people read in a corner: corners float over the page and are hidden when printing.
