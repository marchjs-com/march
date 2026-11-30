`Joined` draws several parts as one piece. Whatever you put in it (cards, a code view, a preview, an input and a
button) loses its own border, rounded corners, margin and shadow; the whole gets one frame, one corner radius and a thin
line between the parts. It is how a live demo and its source code look like a single panel, or how a search field and
its button look like one control. The parts are stacked one under the other by default, or side by side.

## When to use

- A preview with its code, a header with its body, two cards that must read as one surface: **Joined**.
- A text field with a button or a unit attached to it, inside a form: Joined with `direction="horizontal"`; for
  buttons only, **ButtonGroup** gives the same look with button semantics.
- Parts that should stay separate with space between them: **Stack** or **Grid**.
- A single surface with a title and content: one **Card** is enough.

## How it works

`Joined` runs once and returns a `<div class="m-joined">`, a flex column (or row) with `overflow: hidden`, the theme's
border and surface colour, and the chosen radius. A CSS rule on its **direct children** removes their margin, border,
radius and shadow (with `!important`, so it works whatever component they are), and draws a top border (or a start
border, side by side) on every child after the first. What is inside a part keeps its own styling. The class is a
binding, so `direction`, `radius`, `border`, `dividers` and `class` may change from a signal. Other props (`role`,
`aria-*`, `data-*`, `id`, `style`) go to the element.

## Props

- `direction` — `"vertical"` (default: one under the other) or `"horizontal"` (side by side).
- `radius` — corner radius of the whole, a step of the theme's radius scale: `0` (square), `1`, `2`, `3`, `4`, or
  `"full"` (pill). Default: the theme's own radius (`--m-radius`).
- `border` — `false` makes the outer frame transparent (the lines between the parts stay). Default `true`.
- `dividers` — `false` removes the lines between the parts. Default `true`.
- `class` — extra class on the root (`.m-joined`).
- `children` — the parts.

## Example

```tsx
import { Joined, CodeView, TextInput, Button } from "march/ui";

const code = `<Button variant="primary">Save</Button>`;

function Demo() {
  let $query = "";
  return <div>
    {/* a live preview and its source, framed as one panel */}
    <Joined>
      <div class="demo-preview"><Button variant="primary">Save</Button></div>
      <CodeView code={code} lang="tsx" />
    </Joined>
    {/* a search field and its button as one control */}
    <Joined direction="horizontal" radius="full" role="group" aria-label="Search">
      <TextInput bind:value={$query} placeholder="Search…" />
      <Button variant="primary">Search</Button>
    </Joined>
  </div>;
}
```

## Accessibility and keyboard

Joined is a plain `div` and the parts keep their own roles, names and keyboard behaviour. When the parts form one
control (a field and its button), give the Joined `role="group"` and an `aria-label` so assistive technology announces
them together. The focus ring of a part is drawn by that part; at the outer edge it may be clipped by
`overflow: hidden`, so check that inputs at the edges still show a visible focus.

## Common mistakes

- Expecting a part's own border to survive: only direct children are flattened, but they all are. Wrap a part in a
  plain `div` if you want an inner frame to show.
- A menu or tooltip drawn inside a part without a portal: `overflow: hidden` cuts it off. March's Menu, Popover and
  Tooltip open in a layer, so they are not affected.
- Margins between the parts for spacing: they are removed. If the parts need space, they should not be joined.
