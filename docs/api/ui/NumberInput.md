`NumberInput` is a text field for a number that behaves the way people in every country type numbers: a German user can
type `12,5`, an American `12.5`, and both store the number `12.5`. Characters that cannot make a number are refused as
they are typed, so the value is always a real `number` or `null`, never `NaN` and never a string. It also knows the
rest of a numeric field's job: `min` / `max`, rounding to a number of decimals, thousands separators, ArrowUp / ArrowDown
steps and a prefix or suffix such as "kg". Its family presets it for common cases: **IntInput**, **MoneyInput** and
**PercentInput**.

## When to use

- Any field that stores a number (quantity, weight, price, rate): **NumberInput**, or one of its presets.
- Whole numbers only: **IntInput**. Money with a currency symbol: **MoneyInput**. Percentages: **PercentInput**.
- A value chosen by dragging within a range (volume, opacity): **Slider**.
- "Numbers" that are really codes (postcodes, card numbers, phone numbers, PINs): **TextInput** with a mask,
  **PhoneInput** or **CodeInput**; they keep leading zeros and are never added up.
- Why not `<input type="number">`: browsers disagree on decimal commas, it accepts `e`, and its value is a string.

## How it works

The component runs once and returns one `<input type="text">` (wrapped with the prefix / suffix when given). Typing is
handled by the `mask` behaviour with March's number mask (`march/mask`), built from the locale and your props and
rebuilt when they change:

- **While typing.** The locale's separators are used (with `grouping`, thousands separators are inserted as you type);
  either `,` or `.` is accepted as the one decimal point; `-` toggles the sign when `min` allows negatives; a character
  that would make no number, a digit past `max` or one past `decimals` is refused with a short shake of the field
  (`motion`). The value is written on every accepted change. Undo / redo (Ctrl+Z / Ctrl+Y) work.
- **When the field is left.** The value is clamped to `min` / `max`, rounded to `decimals` and padded to
  `minDecimals` (`3` → `3.00`).
- **Arrow keys.** ArrowUp / ArrowDown add or subtract `step` (from `0` when the field is empty), clamped and rounded.
- **Scale.** `scale` lets the field show a different unit than it stores: displayed = value × scale. PercentInput uses
  `scale={100}`.
- **From outside.** A bound value set from code is shown formatted; a value outside `min` / `max` is shown as it is,
  marked invalid, and clamped when the field loses focus.
- Results are rounded to 15 significant digits, so `0.1 + 0.2` steps show `0.3`, not `0.30000000000000004`.

## Props

- `value` / `bind:value` — `number | null`. Default `null` (an empty field).
- `min`, `max` — limits in stored units. `max` refuses digits while typing; both clamp on blur and on arrow steps. With
  `min >= 0` the minus sign cannot be typed.
- `step` — ArrowUp / ArrowDown amount in **displayed** units. Default `1`.
- `decimals` — the most decimal places (typing stops there; the value is rounded). Default: up to 10.
- `minDecimals` — decimal places always shown, padded with zeros (`3` → `3.00` with `2`).
- `grouping` — show thousands separators. Default `false`.
- `scale` — displayed = value × scale. Default `1`.
- `locale` — number format language. Default: the app locale.
- `prefix`, `suffix` — text or a node inside the field's frame, before / after (`"$"`, `"kg"`).
- `motion` — the refusal shake: `false` turns it off, a function `(el) => …` plays your own.
- `ref(el)` — receives the `<input>` element.
- `placeholder`, `inputmode`, `autocomplete` — passed to the input. `inputmode` defaults to `numeric` for whole
  non-negative numbers, else `decimal`.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — the common control props (`class` goes on the wrapper when there is a prefix or suffix).

## Events

`onChange(value)` with the new `number | null` after each accepted change, arrow step and blur clamp.

## Example

```tsx
import { NumberInput } from "march/ui";
import { Field } from "march/forms";

function Shipment() {
  let $weight: number | null = null;
  let $boxes: number | null = 1;
  return <>
    <Field label="Weight" help="Up to 30 kg per parcel">
      {/* 1 decimal, never negative, "kg" inside the frame */}
      <NumberInput bind:value={$weight} min={0} max={30} decimals={1} step={0.5} suffix="kg" />
    </Field>
    <Field label="Boxes">
      <NumberInput bind:value={$boxes} min={1} max={99} decimals={0} />
    </Field>
    <p>{$weight == null ? "Enter a weight" : `Total: ${($weight * ($boxes ?? 0)).toFixed(1)} kg`}</p>
  </>;
}
```

## Accessibility and keyboard

A plain text input, so screen readers read it as an edit field with its Field label. `inputmode` makes phones show a
numeric or decimal keypad. While the typed text is invalid the field has `aria-invalid="true"` (also when `invalid` is
set or the Field has an error). ArrowUp / ArrowDown step the value; there are no spin buttons to aim at.

## Common mistakes

- Treating the value as a string (`$n + 1` giving `"51"`): it is a `number` or `null`. Check for `null` before maths.
- Using `step` in stored units with `scale`: the step is in displayed units (PercentInput `step={5}` is 5 %).
- Expecting a typed value above `max` to be clamped while typing: the extra digit is refused; clamping happens on blur.
- Storing codes with leading zeros (`007`) in a NumberInput: the number `7` is stored. Use a TextInput.
- Combining `scale` (other than `1`) with `decimals` in this version: the blur and arrow-key rounding uses the wrong
  unit (with `scale={100}` and `decimals={2}` the stored value is rounded to a whole number). Avoid the combination
  until it is fixed; see PercentInput.
