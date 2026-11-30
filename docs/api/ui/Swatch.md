`Swatch` is a small sample of a colour or a gradient: the squares of a palette, the presets of a gradient editor, the
tones of a theme scale, the dot next to a label colour. Give it any CSS colour (`"#ff7a1a"`, `"oklch(70% .15 50)"`,
`"rgb(0 0 0 / .4)"`), a gradient (`"linear-gradient(…)"`) or a March colour token (`"brand-blue"`). Without `onClick` it
is a picture; with `onClick` it becomes a button that tells screen readers whether it is the selected one. Transparent
colours are drawn over a checkerboard so their opacity is visible.

## When to use

- Showing or picking one colour among a fixed set (a palette row, label colours, theme accents): **Swatch**, one per
  colour, with `selected` and `onClick`.
- Letting the person type or pick any colour: **ColorInput** (a native picker drawn as a Swatch plus a hex field).
- A full picker with palettes, gradients and contrast checks: **ColorPicker**.
- Only the checkerboard behind something else: the `CHECKER` class.

## How it works

The component runs once. It decides its element at creation: a `<button type="button">` when `onClick` is given,
otherwise a `<span>`. Every other prop that can change (`color`, `selected`, `label`, `size`, `shape`, `checker`,
`disabled`, `class`) accepts a value or an accessor and updates only what it touches.

- **Colour.** A colour token (one of the theme tokens, or any `brand-*` / `cat-*` name) is written as `data-m-color`,
  so the theme colours it. Anything else is set as the custom property `--m-sample` through the CSSOM, never as a
  style string, so it works under a strict Content Security Policy.
- **Selected.** A ring is drawn around a selected swatch (in the text colour, so it shows on any colour). How it is
  announced depends on the element: a button says `aria-pressed`; with `role="radio"`, `"checkbox"`, `"switch"`,
  `"menuitemradio"` or `"menuitemcheckbox"` it says `aria-checked`; with any other `role` (`"option"`) `aria-selected`.
  When `selected` is not given at all, nothing is announced.
- **Static swatch.** With a `label` it is `role="img"` named by the label; without one it is `aria-hidden` decoration.
  With children (content over the colour) it is neither, so the content stays reachable.
- **Mark.** `mark` draws something on the selected swatch only: `true` a tick, or your own icon / text / node.

## Props

- `color` — CSS colour, gradient or colour token. Live.
- `selected` — `true` draws the ring (and the mark) and sets the ARIA state above. Live.
- `label` — accessible name ("Orange"); on a clickable swatch it is also the `title` tooltip.
- `size` — `"xs"`, `"sm"`, `"md"` (default), `"lg"`.
- `shape` — `"round"` (default, a rounded square), `"square"`, `"circle"`.
- `checker` — checkerboard under the colour, default `true`; `false` puts the page surface there.
- `mark` — `true`, an icon, text or a node drawn on a selected swatch; `false` / unset (default) shows only the ring.
- `onClick(e)` — makes it a button.
- `disabled` — disables the clickable swatch.
- `children` — content drawn over the colour, such as `"Aa"` for a text-colour preview.
- `class` — extra classes. Any other attribute (`role`, `aria-*`, `data-*`, `tabindex`, `title`, `id`) goes to the
  element.

## Events

`onClick(e)` with the native `MouseEvent`; any other `on…` prop is passed to the element.

## Example

```tsx
import { Swatch } from "march/ui";
import { For } from "march";

const PALETTE = [
  { name: "Orange", value: "#ff7a1a" },
  { name: "Blue", value: "#2563eb" },
  { name: "Blue, 40%", value: "rgb(37 99 235 / .4)" },
  { name: "Sunset", value: "linear-gradient(135deg, #ff7a1a, #7c3aed)" },
];

function LabelColor() {
  let $color = PALETTE[0]!.value;
  // a radio group of swatches: each one says aria-checked
  return <div role="radiogroup" aria-label="Label colour" class="palette">
    <For each={PALETTE} key="value">{(c) =>
      <Swatch role="radio" color={c().value} label={c().name} selected={$color === c().value} mark
        onClick={() => { $color = c().value; }} />
    }</For>
  </div>;
}
```

## Accessibility and keyboard

A clickable swatch is a native button: Tab focuses it, Enter and Space activate it. Always give it a `label`, because a
colour alone means nothing to a screen reader. For a set where one swatch is chosen, wrap them in `role="radiogroup"` and
pass `role="radio"`, so the choice is read as "checked". Arrow-key movement between swatches is not built in; use the
roving-focus behaviour if you need it. Hover motion stops under reduced motion.

## Common mistakes

- No `label` on a clickable swatch: screen readers announce an unnamed button.
- Adding `onClick` later: whether it is a button is decided when it is created. Render a clickable swatch from the start
  and use `disabled` instead.
- Passing `selected={undefined}` to mean "not selected": then no ARIA state is written at all. Pass `false`.
- Using `style={{ background: … }}` to colour it: use `color`; the background belongs to the checkerboard.
