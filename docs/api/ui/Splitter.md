`Splitter` puts two panes next to each other (or one above the other) with a handle between them that the user drags to
give one pane more room and the other less: a file list and a preview, an email list and the open message, code and
its output. The panes share the Splitter's box as a percentage, each keeps a minimum share so it never disappears, and
the handle also works from the keyboard. In a right-to-left page the start pane is on the right and dragging follows
what the user sees.

## When to use

- Two areas that share one box and whose balance the user may change: **Splitter**.
- One panel with its own width next to free-flowing content (a sidebar): a **ResizeHandle** on the sidebar's edge, so
  the size is in px and the rest of the page flows.
- More than two panes, tabs inside panes, panels that can be moved around: **DockLayout**.
- A list on the left and details on the right with no resizing: **ListDetail**.

## How it works

`Splitter` renders a grid of three cells: the start pane, the handle, the end pane. The share of the first pane lives
in an internal signal, a number from 0 to 1, written to the root as the CSS variable `--m-split`; the second pane takes
the rest. Dragging or a key only changes that variable, so the panes are never re-created and their state (scroll
position, inputs, running components) survives.

The share always stays between `min` and `1 − min`: a drag or a value outside is clamped, and so is the first share
(`initial={0.1}` with `min={0.2}` starts at 0.2). The handle is a `ResizeHandle` placed `between` the panes, working in
percent: arrow keys move 5 %, Shift + arrow and Page Up / Down 20 %, Home / End jump to the limits, Enter and a double
click go back to `initial` (0.5 when not given). While dragging the root has `is-dragging` and text selection is off.

The Splitter can be used two ways. **Uncontrolled**: give `initial` and, if you want to know, `onChange`. **Controlled
from outside**: pass `value` (a signal or accessor); when it changes, the Splitter moves to it (clamped). User moves
still change the share at once and call `onChange(share)`, so write the share back into your signal there. A change
that comes in through `value` does not call `onChange`.

The root has a border, rounded corners and a minimum height of 12 rem; give it a height (or put it in a flex/grid cell
that has one) for full-height layouts. Each pane scrolls on its own (`overflow: auto`).

## Props

- `start` — the first pane (left in LTR, right in RTL; top when vertical). Any node. Read once.
- `end` — the second pane. Read once.
- `initial` — the first pane's share at start, 0–1. Default `0.5`. Also the target of Enter / double click.
- `value` — the first pane's share from outside, 0–1, a number or an accessor. Live.
- `onChange` — `(share) => void`, called with the new share whenever the user drags, steps or resets.
- `orientation` — `"horizontal"` (default, side by side) or `"vertical"` (stacked, ↑ ↓ on the handle). Read once.
- `min` — smallest share of either pane, default `0.15`. Keep it under 0.5. Read once.
- `label` — accessible name of the handle, default "Resize" (translated). Say what it divides: "Resize the file list".
- `handle` — `true` (default): a hairline that lights up on hover, focus and drag. `false`: the panes are fixed and a
  plain divider line is drawn (nothing to drag or focus). A node: your own grip drawn on the line (an icon such as
  `moreVertical`).
- `class` — extra classes on the root `.m-splitter`. Parts: `.m-split-pane`, `.m-split-handle`, `.m-split-grip`.
- `m:color` (common prop) — the colour of the handle's line and grip.

## Events

`onChange(share)` is the only event.

## Example

```tsx
import { Splitter } from "march/ui";

function MailView(props: { list: unknown; message: unknown }) {
  // the saved share is the starting point; every user change is kept for next time
  let $share = Number(localStorage.getItem("mail-split")) || 0.35;
  return <div style={{ height: "100%" }}>
    <Splitter
      start={props.list}
      end={props.message}
      value={$share}
      onChange={(s) => { $share = s; localStorage.setItem("mail-split", String(s)); }}
      initial={0.35}
      min={0.2}
      label="Resize the message list"
    />
  </div>;
}
```

Stacked, with a fixed split:

```tsx
<Splitter orientation="vertical" start={<Editor />} end={<Console />} initial={0.7} handle={false} />
```

## Accessibility and keyboard

The handle is a focusable `role="separator"` with `aria-orientation` and `aria-valuenow`, `aria-valuemin`,
`aria-valuemax` in percent, named by `label`. Keys on the focused handle: ← → (↑ ↓ when vertical, mirrored in RTL) by
5 %, Shift + arrow or Page Up / Down by 20 %, Home / End to the limits, Enter back to `initial`, Escape during a drag
puts the share back. With `handle={false}` the divider is a separator that is not focusable.

## Common mistakes

- Passing `value` and ignoring `onChange`: the handle still moves, but your signal keeps the old number, and the next
  time the signal changes the split jumps to it.
- Expecting `start` / `end` to be swapped later by a signal: they are read once; switch the content inside a pane.
- Using `min={0.6}`: both panes cannot have 60 %; keep `min` below 0.5.
- Writing a percentage (`initial={35}`): shares are fractions, 0.35.
