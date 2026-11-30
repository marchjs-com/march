`ColorPicker` is a complete colour chooser in one component: a square where you drag to set saturation and brightness, a
hue slider, an opacity slider, a text field that shows the value as hex, `rgb()` or `hsl()`, an eyedropper, a preview
that compares the new colour with the old one, ready-made palettes and a contrast check against white and black. You
bind it to a string signal and read back a normal CSS colour; no colour maths in your code.

## When to use

- A person must choose any colour: a brand colour, a highlight, a background in a settings page or editor.
- To pick from a few fixed choices, use a **Swatch** list or **ChoicePicker**; a full picker is too much.
- For a native `<input type="color">` (no alpha, no palettes, look decided by the browser): **ColorInput**.
- For a gradient (several colours and an angle): **GradientEditor**, which uses a ColorPicker for each stop.

## How it works

The value is a string in the chosen `format`: `"#f2801f"` (or `"#f2801f80"` with alpha), `"rgb(242 128 31)"`,
`"hsl(27 88% 54%)"`. Inside, the picker keeps the colour as hue, saturation, value and alpha, so dragging stays smooth
and a grey does not lose its hue, and it converts to text only when the value is written.

- It runs once. The thumbs and tracks follow the colour through CSS variables, so a drag updates only styles.
- The value works in both directions. Assign a new colour from outside (any form `parse` understands) and the thumbs
  move; a value that does not parse is ignored. If you pass no value, it starts as `#f2801f`.
- Typing in the text field is forgiving: while the text is not a valid colour the field is marked invalid and the
  value is left alone; on blur the field returns to the real value.
- The switcher (HEX / RGB / HSL) rewrites the value in the new notation straight away.
- **Recent** shows the last colours the person chose (after a drag ends, Enter or leaving the text field, a palette
  click). It lives in this picker instance only.
- Palette entries may be CSS colours or theme tokens (`"brand-orange"`, `"cat-3"`); a token is read from the theme at
  the moment it is clicked, so palettes follow the active theme.
- The contrast badges show the ratio and a grade: AAA (7+), AA (4.5+), AA+ (3+, large text only) or a dash.

## Props

- `value` / `bind:value` — the colour as a CSS colour text. Default `"#f2801f"`. `onChange(v)` is called on every change.
- `format` — `"hex"` (default), `"rgb"` or `"hsl"`: how the value is written. The switcher changes it at run time.
- `alpha` — `true` (default) shows the opacity slider and allows transparency in the value; `false` always writes an
  opaque colour.
- `palettes` — a list of `{ label, colors }` shown under the picker, or `false` for none. Default: the four HADİ colours
  and the theme palette. The Recent group is added after your own list.
- `recent` — how many recent colours to keep, default `8`; `0` hides the group.
- `eyedropper` — default `true`; the button appears only where the browser has the `EyeDropper` API. `eyedropperIcon` swaps
  its icon.
- `contrast` — default `true`: contrast on white and black. `preview` — the old / new preview, default `true`.
  `formats` — the HEX / RGB / HSL switcher, default `true`. `input` — the text field, default `true`.
- `labels` — your own texts for the accessible names and palette titles (`picker`, `area`, `hue`, `opacity`, `eyedropper`,
  `value`, `format`, `contrast`, `onWhite`, `onBlack`, `hadiColors`, `theme`, `recent`).
- `disabled`, `readonly` (no changes; the colour is still readable), `required`, `invalid`, `name`, `id`,
  `aria-label`, `class` as for other form controls.

## Example

```tsx
import { ColorPicker } from "march/ui";

function BrandSettings() {
  let $brand = "#f2801f";
  let $withAlpha = true;

  return <section>
    <ColorPicker
      bind:value={$brand}
      alpha={$withAlpha}
      palettes={[{ label: "Our colours", colors: ["#0b5fff", "brand-green", "#111111"] }]}
    />
    {/* the value is a plain string you can use anywhere */}
    <div style={{ background: $brand, height: "3rem" }}>Preview of {$brand}</div>
  </section>;
}
```

## Accessibility and keyboard

The colour square is a slider with its value spoken in words ("Saturation 87%, brightness 95%"). Arrow keys move by 1,
Shift by 10, Home and End jump (mirrored in right-to-left layouts). Hue and opacity are range sliders with the usual slider keys
and values like "199 degrees". The picker is a labelled group, every button and swatch has an accessible name, and the
preview is announced as "New color …, was …". When `disabled` or `readonly`, nothing can change.

## Common mistakes

- Expecting `var(--x)`, `color-mix()` or `currentColor` to be accepted when typed or bound: they are ignored. CSS colour
  names (`red`, `rebeccapurple`) are accepted in the browser; hex, `rgb()`, `hsl()`, `oklab()` and `oklch()` always work.
- Setting `alpha={false}` but binding a value with transparency: the picker writes an opaque colour on the next change.
- Reading the old colour from the signal after a drag and expecting it unchanged: the signal always holds the current one;
  the old value is only kept in the preview.
- Putting theme tokens into `value`: only palettes accept tokens, `value` takes colours.
