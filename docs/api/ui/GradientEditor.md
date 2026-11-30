`GradientEditor` lets a person build a CSS gradient by hand and gives you the finished CSS value. They choose the type
(linear, radial or conic), turn an angle dial, click the colour bar to add colour stops, drag stops to move them, and edit
the selected stop's colour with a full `ColorPicker`. A large preview shows the result, presets give a quick start and
the CSS can be copied. You bind it to a string signal, and what you get back is a standard `linear-gradient(...)`,
`radial-gradient(...)` or `conic-gradient(...)` text.

## When to use

- A person must design a background, a banner or a chart fill as a gradient.
- For one flat colour: **ColorPicker**. For a fixed set of ready gradients to choose from: show **Swatch** buttons.
- To work with a gradient in code (read its stops, compute a colour, write CSS) use the helpers `parseGradient`,
  `gradientCss` and `colorAt`; the editor itself is built on them.

## How it works

The value is the CSS text. Internally the editor parses it into `{ type, angle, stops }` (`parseGradient`) and writes
it back with `gradientCss`, so what you read is always the editor's normalised form. The default is
`linear-gradient(120deg, #f2801f 0%, #a3338c 100%)`.

- It runs once; the preview, the colour bar and the dial are painted through CSS variables.
- A new value from outside is parsed and replaces the editor's state, including the colour editor of the selected
  stop. Text that is not a gradient is ignored and the editor keeps what it had.
- Click on the bar to add a stop whose colour is the gradient's colour at that point (`colorAt`), so adding never
  changes the look. Drag a stop sideways to move it. Drag it far down, or press Delete / Backspace on it, to remove it.
  At least two stops always remain.
- The angle applies to linear (direction) and conic (start angle); a radial gradient has no angle, so the angle controls
  hide for it. Its shape / position text (`ellipse at 30% 40%`) is kept from the value you bind.
- A preset that is a list of colours or theme tokens is spread evenly along the bar and uses the current type and angle;
  a preset that is a CSS gradient replaces everything.
- Theme tokens (`"brand-orange"`) are resolved to real colours, so the value never contains a token.

## Props

- `value` / `bind:value` — the gradient as CSS text. `onChange(v)` fires on every change.
- `types` — which types to offer: a subset of `["linear", "radial", "conic"]`. With only one type the selector is hidden.
- `presets` — a list of `{ label, value }` where `value` is a CSS gradient or a list of colours / tokens. Default: HADİ
  and theme gradients; `false` hides the row.
- `output` — the CSS line with a copy button (`background: …;`), default `true`.
- `preview` — the large preview on top, default `true`. `dial` — the angle dial, default `true`.
- `angles` — quick angle buttons: default 0 to 315 in steps of 45; your own list of degrees; `false` hides them.
- `hint` — the one-line hint under the colour bar, default `true`. `position` — the numeric field for the selected stop's
  position (percent), default `true`.
- `labels` — your own texts (`editor`, `preview(css)`, `type`, `linear`, `radial`, `conic`, `angle`, `degrees(n)`,
  `quickAngles`, `stops`, `stop(number, color)`, `hint`, `position`, `presets`, `preset(name)`, `copy`, `copied`).
- `disabled`, `readonly` (nothing can be changed), `aria-label`, `class` (on the editor's card).

## Example

```tsx
import { GradientEditor } from "march/ui";

function HeroDesigner() {
  let $bg = "linear-gradient(135deg, #f2801f 0%, #a3338c 100%)";

  return <div class="designer">
    <GradientEditor
      bind:value={$bg}
      types={["linear", "radial"]}
      angles={[0, 90, 180, 270]}
      presets={[{ label: "Sunset", value: ["#f2801f", "#a3338c"] }, { label: "Ocean", value: ["brand-blue", "brand-green"] }]}
    />
    {/* the value is valid CSS: use it directly */}
    <header class="hero" style={{ background: $bg }}>Welcome</header>
  </div>;
}
```

## Accessibility and keyboard

Each stop is a button with the slider role and a name like "Stop 2: #a3338c"; only the selected stop is in the Tab
order. Arrow keys move it by 1 (Shift by 10), Home and End jump to 0 and 100, Delete or Backspace removes it. The angle dial
is a slider too: arrows change the angle by 1 degree, and holding Shift while dragging snaps to 15. The quick angles are
toggle buttons. The preview has a text description of the CSS, and the copy button announces "Copied".

## Common mistakes

- Binding a value that is not a linear, radial or conic gradient (a plain colour, `url(...)`): it is ignored and the
  editor shows its default or last good gradient.
- Expecting the written CSS to be the text you provided: it is rewritten (positions rounded to one decimal, colours as the
  colour editor writes them); `repeating-` and a radial shape / position are kept.
- Setting an angle for a radial gradient and expecting a visible effect: a radial gradient ignores the angle, so nothing
  changes (use a shape such as `ellipse at top`).
- Wanting one stop: the editor needs at least two.
