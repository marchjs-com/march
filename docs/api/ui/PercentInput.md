`PercentInput` is `NumberInput` preset for percentages. The person types `12.5` and sees `12.5 %`, while your code
stores the fraction `0.125`, the form most calculations and APIs expect (`price * (1 - rate)`). With `fraction={false}`
it stores `12.5` instead, for APIs that keep percentages as plain numbers. A `%` sign sits inside the field's frame and
up to 2 decimals can be typed.

## When to use

- Rates, discounts, tax, progress targets, shares of a whole: **PercentInput**.
- A percentage picked by dragging (opacity, volume): **Slider**.
- An amount of money: **MoneyInput**; any other unit: **NumberInput** with `suffix`.

## How it works

`PercentInput(props)` calls `NumberInput` with these live overrides:

- `scale` — `100` (displayed = stored × 100), or `1` with `fraction={false}`.
- `suffix` — always `"%"`.
- `decimals` — `props.decimals`, else `2` (decimals of the **displayed** number: `12.25 %`).

Everything else is NumberInput's: locale-aware typing (`12,5` or `12.5`), refusal of characters that make no number or
digits past `max`, `step` for ArrowUp / ArrowDown (in displayed units: `step={5}` is 5 %), `null` for an empty field.

`min` and `max` are in **stored** units: with the default fraction form, "0 % to 100 %" is `min={0} max={1}`; with
`fraction={false}` it is `min={0} max={100}`.

## Props

All props of **NumberInput**, plus:

- `fraction` — `true` (default) stores `0.125` for 12.5 %; `false` stores `12.5`.
- `decimals` — decimals typed and shown. Default `2`.
- `min`, `max` — limits in stored units (see above).
- `step` — arrow step in percent points. Default `1`.

`suffix` and `scale` are set by the preset; values you pass for them are replaced.

## Example

```tsx
import { PercentInput } from "march/ui";
import { Field } from "march/forms";

function Discount(props: { price: number }) {
  // stored as a plain percent number (see Common mistakes)
  let $rate: number | null = 15;
  const final = () => props.price * (1 - ($rate ?? 0) / 100);
  return <>
    <Field label="Discount" help="0 to 90 %">
      <PercentInput bind:value={$rate} fraction={false} min={0} max={90} step={5} />
    </Field>
    <p>Final price: {final().toFixed(2)}</p>
  </>;
}
```

## Accessibility and keyboard

As NumberInput: a text input labelled by its Field, a decimal keypad on phones, `aria-invalid` while the text is
invalid, ArrowUp / ArrowDown to step. The `%` is plain text in the frame, read together with the field.

## Common mistakes

- **Known issue in this version:** with the default fraction form (`scale` 100), leaving the field and the arrow keys
  round the stored fraction to a whole number, so `0.125` (12.5 %) becomes `0` and ArrowUp from 50 % jumps to 100 %.
  The rounding runs in the wrong unit. Until it is fixed, use `fraction={false}` (as in the example) and divide by 100
  yourself.
- Writing `max={100}` with the fraction form: the limit is in stored units, so it allows 10 000 %. Use `max={1}`.
- Expecting the `%` to be part of the value: the value is a number; the sign is only drawn.
