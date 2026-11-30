`Slider` picks a number by dragging a thumb along a track: a volume, an opacity, a price limit, a hue. It is a native
`<input type="range">` styled by the theme, with the current value shown next to it in an `<output>`, so the person sees
the exact number while dragging. `format` turns that number into text ("40 %", "€120", "Medium"). For pickers where the
track itself carries meaning — a hue strip, a colour ramp — `track` replaces the browser's track with your own and
draws the thumb on top.

## When to use

- A number in a known range where the rough position matters more than typing an exact value: **Slider**.
- An exact number (an amount, a quantity): **NumberInput**; a slider and a number field side by side also works.
- A score on a few steps given with one click: **Rating** or **Segmented**.
- A range with two ends (min and max price): two Sliders, or a dedicated range component.

## How it works

The component runs once and returns a `span.m-slider-wrap` holding the input (inside a rail when `track` is given) and
the `<output>`.

- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; the default is `min` (`0`). While
  the person drags, every `input` event writes the number (`onChange(v)`), so a bound signal follows the thumb live.
  When the change is finished — pointer released, or each key press — `onCommit(v)` is called once, after `onChange`.
  Use it for the expensive part (saving, a request).
- `min`, `max`, `step` are live attributes of the input (defaults `0`, `100`, `1`); the browser snaps the value to them.
- The `<output>` shows `format(v)` or the plain number and is tied to the input with `for`. `showValue={false}`
  removes it.
- `valueText(v)` sets `aria-valuetext`, the text screen readers say instead of the bare number ("40 degrees").
- `track`: `true` draws a ramp in the control's colour, a string is a class name whose CSS paints the track (a
  gradient), a node is drawn as the track. The input stays a native range on top, so keyboard, forms and screen readers
  work as usual; the thumb is drawn, and `--m-slider-thumb` sets its fill (the picked colour, for example).
- `disabled` and `readonly` both disable the input. Inside a `<Field>` its id, label, `aria-invalid` and
  `aria-describedby` come from the field.

## Props

- `value` / `bind:value` — `number`, default `min`.
- `min`, `max`, `step` — numbers, defaults `0`, `100`, `1`.
- `format` — `(v) => text or node` for the shown value.
- `showValue` — `false` hides the value.
- `valueText` — `(v) => string` for `aria-valuetext`.
- `track` — `true`, a class name, or a node.
- `onChange` — `(v) => void` on every movement; `onCommit` — `(v) => void` once per finished change.
- Common control props: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onFocus`,
  `onBlur`, `class` (on the wrapper). Colour comes from `m:color`.

## Events

`onChange(v)` while the value moves, `onCommit(v)` when the person lets go (or after each key press), `onFocus` /
`onBlur` from the input.

## Example

```tsx
import { Slider, Field } from "march/ui";

function PhotoAdjust(props: { apply: (s: { brightness: number; hue: number }) => void }) {
  let $brightness = 100;
  let $hue = 200;
  const save = () => props.apply({ brightness: $brightness, hue: $hue });
  return <div>
    {/* the preview follows every movement; the request is sent once, on release */}
    <Field label="Brightness">
      <Slider bind:value={$brightness} min={0} max={200} step={5} format={(v) => `${v} %`} onCommit={save} />
    </Field>
    {/* --m-slider-thumb is inherited: set it on an ancestor to fill the thumb with the picked hue */}
    <div style={`--m-slider-thumb: hsl(${$hue} 80% 50%)`}>
      <Field label="Hue">
        <Slider bind:value={$hue} max={360} track="hue-strip" showValue={false}
          valueText={(v) => `${v} degrees`} onCommit={save} />
      </Field>
    </div>
    <img src="/photo.jpg" alt="" style={`filter: brightness(${$brightness}%) hue-rotate(${$hue}deg)`} />
  </div>;
}
// CSS: .hue-strip { background: linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red); }
```

## Accessibility and keyboard

A native range input: ← ↓ and → ↑ step by `step`, Page Up / Page Down take bigger steps, Home / End jump to `min` /
`max`. Its name comes from the Field (or `aria-label`); give `valueText` when the number alone means little (a hue, a
size name). The visible `<output>` is linked to the input with `for`.

## Common mistakes

- Saving in `onChange`: it fires many times per drag; save in `onCommit`.
- A `step` that does not divide `max - min`: the browser cannot reach `max`; pick a step that fits.
- Hiding the value and giving no `valueText`: screen readers say only a number like "200", which may mean nothing.
- Expecting `readonly` to keep the slider focusable: it is disabled like `disabled`.
