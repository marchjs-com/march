`IntInput` is `NumberInput` preset for whole numbers: `decimals` defaults to `0`, so the person can type only digits
(and a minus sign when `min` allows it), and the stored value is always an integer or `null`. Use it for counts, ages,
quantities, seats, years: anything where "2.5" makes no sense. Everything else is NumberInput: locale-aware typing,
`min` / `max`, ArrowUp / ArrowDown steps, prefix and suffix.

## When to use

- A count or quantity with no fractions: **IntInput**.
- A number that can have decimals: **NumberInput** (or MoneyInput / PercentInput).
- A small range picked by dragging: **Slider**.
- Identifiers that look like numbers (order numbers, postcodes): **TextInput**; they are not quantities and may start
  with zeros.

## How it works

`IntInput(props)` calls `NumberInput` with the same props and one live override: `decimals` is `props.decimals ?? 0`.
So with no `decimals` prop:

- a typed decimal separator is refused (with the refusal shake);
- a pasted text with decimals is rounded to the nearest integer (`3.6` → `4`), and a value with decimals set from
  code is rounded when the field is left;
- the phone keypad is `inputmode="numeric"` when `min` is `0` or more, `decimal` otherwise (to allow the minus sign).

All other props and behaviour are NumberInput's; see its page for the full list.

## Props

The props of **NumberInput**. The ones that matter most here:

- `value` / `bind:value` — `number | null` (an integer). Default `null`.
- `min`, `max` — limits; `max` refuses digits while typing, both clamp on blur and arrow steps.
- `step` — ArrowUp / ArrowDown amount. Default `1`.
- `grouping` — thousands separators (`12,500`). Default `false`.
- `prefix`, `suffix` — text in the frame (`"pcs"`, `"seats"`).
- `decimals` — you may still pass it; then it wins over the preset `0`.

## Example

```tsx
import { IntInput } from "march/ui";
import { Field } from "march/forms";

function Booking() {
  let $guests: number | null = 2;
  return <Field label="Guests" help="1 to 12 people">
    {/* digits only; arrows step by one; never below 1 or above 12 */}
    <IntInput bind:value={$guests} min={1} max={12} suffix="people" />
  </Field>;
}
```

## Accessibility and keyboard

As NumberInput: a text input with the Field's label, `aria-invalid` while the text is invalid, ArrowUp / ArrowDown to
step, and a numeric keypad on phones for non-negative values.

## Common mistakes

- Expecting `null` to become `0`: an empty field stores `null`. Use `$guests ?? 0` where you need a number.
- Passing `decimals={2}` to IntInput: it wins over the preset and the field accepts decimals again. Use NumberInput
  when fractions are allowed, so the intent is clear.
