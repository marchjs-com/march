`BeforeAfter` lays two versions of something on top of each other and gives the visitor a divider to drag, so they can
wipe from one to the other: a photo before and after retouching, an old and a new interface, a slow and a fast chart. It
shows a difference faster than two separate pictures can, because the eye compares the same pixels.

## When to use

- A visual before / after: images, screenshots, two small mock-ups, two charts: **BeforeAfter**.
- Two things to compare as data, row by row: `HonestCompare`.
- Switching between two views with a click or a tab: `Tabs` or `SegmentedControl`.

## How it works

`BeforeAfter` runs once. It draws the `after` layer, the `before` layer on top of it clipped to the divider, optional corner
labels and a handle (`role="slider"`). One internal number, `0`–`100`, is the divider position measured from the start
side; the layers follow it through a CSS variable, so dragging only updates that variable.

- **Dragging.** A press anywhere in the area moves the divider there and starts a drag; the handle gets focus. With
  `follow`, the divider also tracks a *mouse* pointer while it is over the area, with no press (touch pointers still need
  a press).
- **Keyboard.** On the focused handle the arrow keys move the divider by `step` percent (default 1); Shift or the
  Page keys move it by ten steps; Home and End jump to 0 and 100. Left / Right swap in right-to-left text.
- **Orientation.** `horizontal` (default): the divider is vertical and moves across, the `before` side is the start side.
  `vertical`: the divider is horizontal and moves down, `before` is on top. The horizontal mode mirrors in RTL.
- **Control.** `value` sets the position (a number or an accessor, default 50); when it changes, the divider follows.
  `onChange(n)` is called after every user move (not for changes you made through `value`) with a number rounded to one
  decimal.
- **Hint.** When half of the area first scrolls into view, the divider sways once to show it can move (`hint={false}`
  turns it off; reduced motion and any earlier touch skip it).
- **Labels.** `beforeLabel` and `afterLabel` are small badges in the corners; each fades out when the divider gets close
  to its side (under 14 % or over 86 %).
- A string or number as `before` / `after` is drawn as large centred text, a quick sketch; anything else is used as the
  layer content (an image, a node, a component).

## Props

- `before`, `after` (required) — the two layers.
- `beforeLabel`, `afterLabel` — corner chips.
- `value` — position in percent (default 50). `onChange` — user moves.
- `orientation` — `"horizontal"` (default) or `"vertical"`. `follow` — track the mouse pointer.
- `hint` — the first-sight sway (default true).
- `ratio` — CSS `aspect-ratio` of the area, e.g. `"16 / 9"`; without it the area is as tall as the layers.
- `label` — accessible name of the group and the handle (default "Before and after"). `valueText` — `(value) => string`
  for the slider's spoken value (default "40% before, 60% after").
- `grip` — the round grip: `true` (two arrows), `false` (the line only) or your own node.
- `step` — keyboard step in percent (default 1). `class` — extra class on the root.

## Example

```tsx
import { BeforeAfter } from "march/landing";

function Redesign() {
  let $pos = 50;
  return <section>
    <BeforeAfter
      ratio="16 / 9"
      value={$pos}
      onChange={(v) => { $pos = v; }}
      beforeLabel="2023"
      afterLabel="Today"
      label="Dashboard redesign"
      before={<img src="/img/dash-old.png" alt="The old dashboard" width="1600" height="900" />}
      after={<img src="/img/dash-new.png" alt="The new dashboard" width="1600" height="900" />}
    />
    <p>The divider is at {$pos}%.</p>
  </section>;
}
```

## Accessibility and keyboard

The root is a `group` and the handle a `slider` with `aria-valuemin` 0, `aria-valuemax` 100, `aria-valuenow`,
`aria-orientation` and a spoken `aria-valuetext`. The corner labels are hidden from screen readers (put real meaning in
the images' `alt` text or in `label`). The handle is in the tab order.

## Common mistakes

- Giving the two layers different aspect ratios without setting `ratio`: the area follows the layers' own height and
  one of them is cropped. Set `ratio` and keep the images the same shape.
- Expecting `onChange` to fire when you change `value` yourself: it reports only the visitor's moves.
- Using `follow` as the only way to move on a phone: touch pointers are ignored by it; a drag always works.
- Images without `alt`: the layers are content; describe both.
