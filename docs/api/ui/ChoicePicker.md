`ChoicePicker` is a single-choice control that chooses its own look from the options you give it. You hand it a list
and a value; it decides whether a segmented row, a set of chips, preview cards or a searchable combobox fits best, so a
settings panel never hides three options behind a drop-down and never lays out forty of them as buttons. The value is
the value of the one picked option (or `null`).

## When to use

- An options panel or a settings form where the list of options comes from data and can be short or long:
  **ChoicePicker**.
- You already know the look you want: use that component directly (**Segmented**, **RadioGroup** with
  `variant="chip"` or `"card"`, **Combobox**). ChoicePicker adds nothing then except the `kind` switch.
- Several values may be picked: **CheckboxGroup** or Combobox with `multiple`.
- A long list inside a dense form row where a closed field is expected: **Select** or **Combobox**.

## How it works

With `kind="auto"` (the default) the look is chosen by `pickerKind` with this rule, checked in order:

1. 10 or more options → `"combobox"` (type to filter).
2. Any option has a `preview` → `"cards"` (preview tiles, 16:10).
3. At most 6 options whose labels add up to 42 characters or fewer → `"segmented"` (fits a phone's width).
4. Otherwise → `"chips"`.

Any other `kind` forces that look; `"grid"` is only reachable by forcing it and draws square tiles, good for
swatch-like choices (blend modes, textures).

The component returns a computed node: the look is rebuilt **only when the options or `kind` change**, never when the
value changes, so focus and the sliding Segmented indicator are kept while the person picks. The same props object is
handed on, so `bind:value`, `disabled`, `aria-label` and the other common props stay live in the part:

- `segmented` → `Segmented`; `combobox` → `Combobox`.
- `chips` → `RadioGroup` with `variant="chip"`, `inline`, `size="sm"`.
- `cards` / `grid` → `RadioGroup` with `variant="card"`, `inline`, `size="sm"`; each option's `preview` is called once
  and shown as the card's picture, and `hint` is dropped to keep tiles compact.

Parts are drawn with `h(...)`, so `m:parts={{ Segmented: {…}, RadioGroup: {…} }}` on a parent reaches them.

## Props

- `value` / `bind:value` — the picked option's value, or `null` (default).
- `options` — `[value]`, `[{ value, label, hint?, disabled?, preview? }]` or a comma-separated text (`"Day, Week,
  Month"`). `preview` is a node or a `() => node`, drawn in the card / tile.
- `kind` — `"auto"` (default), `"segmented"`, `"chips"`, `"cards"`, `"grid"` or `"combobox"`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `labelledby`, `describedby`, `onBlur`,
  `class` — the props every control takes; they reach whichever part is drawn.

## Events

`onChange(value)` after every pick, as on the part it draws.

## Example

```tsx
import { ChoicePicker, Swatch } from "march/ui";
import { Field } from "march/forms";

const BLENDS = ["normal", "multiply", "screen", "overlay", "darken", "lighten"];

function LayerOptions(props: { fonts: string[] }) {
  let $align = "start";
  let $blend = "normal";
  let $font: string | null = null;
  return <>
    {/* 3 short labels: drawn as a segmented row */}
    <Field label="Align" group><ChoicePicker bind:value={$align} options="start, center, end" /></Field>
    {/* forced square tiles with a preview of each mode */}
    <Field label="Blend" group>
      <ChoicePicker bind:value={$blend} kind="grid"
        options={BLENDS.map((m) => ({ value: m, label: m, preview: () => <Swatch color="linear-gradient(90deg, #ff7a1a, #2563eb)" /> }))} />
    </Field>
    {/* 10+ options: drawn as a combobox you can type into */}
    <Field label="Font"><ChoicePicker bind:value={$font} options={props.fonts} /></Field>
  </>;
}
```

## Accessibility and keyboard

Whatever look it takes, it follows that component's pattern. Segmented, chips, cards and tiles are a `role="radiogroup"`
with `role="radio"` items: Tab enters the group, arrows move the choice. The combobox look is the WAI-ARIA combobox: focus
stays in the text field, ↑ ↓ move through the list, Enter picks, Escape closes. Use `<Field group>` for the radio looks
so the label names the whole group.

## Common mistakes

- Building the options inline from a signal that changes on every pick (for example adding `selected` flags): the look
  is rebuilt each time and focus is lost. Keep options independent of the value.
- Expecting `hint` in cards or tiles: it is dropped there; put the text in `label` or in the preview.
- Counting on `"grid"` from `auto`: auto picks `"cards"` for previews; pass `kind="grid"` for square tiles.
- Using it for a multi-pick: the value is one option, never an array.
