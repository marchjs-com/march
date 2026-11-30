`PhoneInput` is the field for a phone number. While the person types, the digits are grouped in the format of the
number's country (`(532) 111 22 33` in Turkey, `7700 900123` in the UK), but the value you receive is always one
canonical string of `+` and digits (`"+905321112233"`), ready to store, compare or send to an SMS service. Pasted
numbers in any common form (`+44 …`, `0044 …`, `0…`) are read correctly. It is a `TextInput` with the `phone()` mask
of `march/mask`, so the caret behaviour, the error line and the Field wiring are the same as there.

## When to use

- Any phone number field (sign-up, delivery contact, two-factor setup): **PhoneInput**.
- Cleaning numbers that did not come through the field (an import, an API): **normalizePhone**.
- A Turkish mobile number with a fixed `0 (5xx)` layout only: a TextInput with `phoneTR()` from `march/mask/presets`.
- Something that only looks like digits (an order code, a PIN): a TextInput with a pattern mask or **CodeInput**.

## How it works

The component builds a TextInput with `type="tel"`, `inputmode="tel"`, a `phone({ country })` mask and
`maskValue="parsed"`.

- **With `country`** — a calling code (`"+44"`) or an ISO code (`"GB"`) — the calling code is shown as a fixed prefix
  inside the frame, the person types the national number, and the value is the calling code plus that number. A trunk
  `0` typed or pasted at the start is dropped, and a pasted number that already carries the country code is not
  doubled. With an ISO code, the prefix shows `+` until the country table has loaded, then the code (`+44`).
- **Without `country`** the number is international: the person types `+` and the calling code, and the grouping
  follows the country that code belongs to. `onMaskState` reports that country as `name` (`"GB"`), so you can show a
  flag or validate per country.
- The country formats are a separate small chunk loaded on first use; until it arrives the digits are grouped
  generically and then formatted again.
- The number counts as complete when the country's format is filled. Without a `<Field>`, a number left incomplete
  when the person leaves the field shows "Enter a valid phone number" under the input and marks it invalid; inside a
  Form the schema decides.

## Props

- `value` / `bind:value` — `string`, `"+"` and digits; default `""`. `onChange(value)` on every change.
- `country` — `"+90"`, `"90"` or `"TR"`; without it the number is international.
- `placeholder` — your text; with `maskPlaceholder="eager"` the template itself shows.
- `autocomplete` — default `"tel-national"` with `country`, `"tel"` without.
- `prefix` / `suffix` — used when there is no `country` (with a country the prefix is the calling code).
- `maskPlaceholder` — `"lazy"` (default), `"eager"` (`(___) ___ __ __`) or `"ghost"`.
- `maskMotion` — the mask's small animations; `false` turns them off.
- `maskDone` — the check mark of a complete number; `false` hides it.
- `onMaskState` — `(state) => void` with `{ text, raw, complete, error, value, name }`.
- Common control props: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onFocus`,
  `onBlur`, `class` (also `error`, `errorSpace`, `onComplete` as on TextInput).

## Events

`onChange(value)` with the canonical number; `onMaskState(state)` on every change; `onComplete(state)` each time the
number becomes complete.

## Example

```tsx
import { PhoneInput, Field } from "march/ui";

function ContactStep() {
  let $phone = "";
  let $intl = "";
  let $region = "";
  return <div>
    {/* national: the person types "0532 111 22 33", the value is "+905321112233" */}
    <Field label="Mobile number"><PhoneInput bind:value={$phone} country="TR" /></Field>
    {/* international: the country follows the calling code typed */}
    <Field label="Office line" help={$region ? `Country: ${$region}` : "Start with + and the country code"}>
      <PhoneInput bind:value={$intl} maskPlaceholder="ghost" onMaskState={(s) => { $region = s.name ?? ""; }} />
    </Field>
  </div>;
}
```

## Accessibility and keyboard

`type="tel"` and `inputmode="tel"` bring up the phone keypad on mobile. The calling-code prefix is plain text read with
the field. The format hint is linked with `aria-describedby`; screen readers hear completion and errors, not every
digit. Numbers always read left to right, also in right-to-left pages. Undo and redo keep working.

## Common mistakes

- Storing what is displayed: the field shows `(532) 111 22 33`, but `value` is `+905321112233`; store the value.
- Formatting the value again before saving: it is already canonical; format only for display.
- Expecting a full validity check: the field checks the format length, not that the number is in service.
- Passing an ISO code to `normalizePhone` because PhoneInput accepts one: the function needs the calling code.
