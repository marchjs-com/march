`ColorInput` is a form field for one colour written as `#rrggbb`: a colour sample you click to open the browser's own
colour picker, and next to it a text field where the hex code can be typed or pasted. The two are kept in sync: picking
in the native picker writes the text, typing a valid hex moves the sample. Use it wherever a form stores a single
colour: a brand colour, a label colour, a theme accent.

## When to use

- A form field that stores one opaque colour as hex: **ColorInput**.
- Choosing from a fixed set of colours: a row of **Swatch** buttons (or ChoicePicker with swatch previews).
- Palettes, opacity, gradients, colour spaces or contrast checks: **ColorPicker**.

## How it works

The component runs once and returns a `<span class="m-color">` with up to two parts:

- **The sample.** A `Swatch` (no checkerboard) shows the current colour. A native `<input type="color">` lies over it,
  invisible, so the click, the keyboard and the operating system's picker are the browser's. Choosing a colour writes
  it in lower case (`"#1d9ad6"`). When the current value is not a valid `#rrggbb`, the sample and the native picker show
  `#000000`.
- **The text field.** A `TextInput` bound to the same value, limited to 7 characters, with spell check and autocomplete
  off. Every keystroke is trimmed and lower-cased and written to the value **as it is**: there is no hex validation, so
  while typing the value can be `"#1d"`, and any text the person leaves there stays in the value.
- `swatch={false}` leaves only the text field; `text={false}` leaves only the sample, and then the native picker
  becomes the labelled control (it takes `id`, `name`, `aria-*` and the Field's label).
- `disabled` or `readonly` disables the native picker; the text field follows TextInput's own `disabled` / `readonly`.

## Props

- `value` / `bind:value` — the colour as a string, normally `#rrggbb` in lower case. Default `""`.
- `swatch` — `false` removes the sample and native picker.
- `text` — `false` removes the text field.
- `swatchLabel` — accessible name of the native picker. Default: `aria-label`, else "Pick a color".
- `placeholder` — placeholder of the text field. Default `"#RRGGBB"`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — the common control props. With the text field shown, they go to the text field; `class` is on the wrapper.

## Events

`onChange(value)` on every pick and every keystroke in the text field.

## Example

```tsx
import { ColorInput } from "march/ui";
import { Field } from "march/forms";

const HEX = /^#[0-9a-f]{6}$/;

function BrandSettings(props: { save: (color: string) => void }) {
  let $color = "#ff7a1a";
  // the text field accepts any typing: check the format before saving
  const valid = () => HEX.test($color);
  return <form on:submit|prevent={() => valid() && props.save($color)}>
    <Field label="Brand color" error={valid() ? null : "Use the #rrggbb form"}>
      <ColorInput bind:value={$color} />
    </Field>
    {/* only the sample, for a compact toolbar */}
    <ColorInput bind:value={$color} text={false} swatchLabel="Brand color" />
  </form>;
}
```

## Accessibility and keyboard

Both parts are native inputs in the Tab order. The native picker has its own name ("Pick a color" or `swatchLabel`)
and opens with Enter or Space as in any browser; the text field takes the Field's label. With `text={false}` the native
picker takes the Field label and `aria-label` itself.

## Common mistakes

- Saving the value without checking it: the text field writes partial or invalid text. Test it with
  `/^#[0-9a-f]{6}$/` before saving, as above.
- Using three-digit hex (`"#fff"`), names (`"red"`) or `rgb()`: the native picker only understands `#rrggbb`, so the
  sample shows black. Store six-digit hex.
- Expecting transparency: the native picker has no alpha channel. Use ColorPicker for colours with opacity.
- Passing the value in upper case and comparing it later: picks and typing store lower case.
