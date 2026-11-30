`Select` is the drop-down list of the browser — a real `<select>` — styled to match the other March fields. On phones
it opens the system's own picker wheel or sheet, which is the most comfortable way to choose from a list on a touch
screen. What March adds is the value handling: option values keep their type. Choose `3` and you get the number `3`,
not the string `"3"`; choose an object and you get that object back. You give it a list of options and bind a value,
and it keeps the two in sync.

## When to use

- One choice from a list of known options, especially on mobile: **Select**.
- Two to six options the person should see without opening anything: **RadioGroup** or **Segmented**.
- A long list the person wants to search, or options with icons and hints: **Combobox**.
- Several choices: **MultiSelect** or **CheckboxGroup**.
- A date, a time, a colour: the dedicated pickers (**DatePicker**, **TimeInput**, **ColorInput**).

## How it works

The component runs once and returns the `<select>` element.

- **Options.** `options` is `["Tea", "Coffee"]`, `[{ value, label, disabled }]`, a comma-separated text
  (`"Tea, Coffee"`), or an accessor returning a list; a changing list redraws the options. Each `<option>` gets
  the value's text as its `value` attribute (what a native form submits; objects as JSON), and Select reads the choice
  back by position, which is how numbers and objects survive.
- **Empty choice.** By default the first option is an empty one whose text is `placeholder` (empty when not given);
  choosing it sets the value to `null`. `placeholder={false}` removes it, for a choice that is never empty (a language,
  a currency).
- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; default `null`. Whenever the value
  or the options change, the select shows the option whose value is equal (`===`, or the same JSON for objects); a
  value not in the list shows the empty option.
- **States.** `disabled` and `readonly` both disable the select (a native select has no read-only state). Inside a
  `<Field>` its id, `aria-invalid` and `aria-describedby` come from the field.

## Props

- `value` / `bind:value` — the chosen option's value, default `null`; `onChange(value)` on every change.
- `options` — see above.
- `placeholder` — text of the empty first option, or `false` for none.
- `disabled`, `readonly` — both disable the select.
- Common control props: `id`, `name`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`, `onBlur`, `class`.

## Events

`onChange(value)` with the typed value (or `null` for the empty option) when the person picks an option; `onFocus` and
`onBlur` from the select.

## Example

```tsx
import { Select, Field } from "march/ui";

const currencies = [
  { value: "EUR", label: "Euro (€)" },
  { value: "USD", label: "US dollar ($)" },
  { value: "TRY", label: "Turkish lira (₺)" },
];
const sizes = [{ value: 10, label: "10 per page" }, { value: 25, label: "25 per page" }, { value: 50, label: "50 per page" }];

function ShopSettings() {
  let $currency = "EUR";
  let $pageSize = 25;
  let $country: string | null = null;
  return <div>
    {/* never empty: no placeholder option */}
    <Field label="Currency"><Select bind:value={$currency} options={currencies} placeholder={false} /></Field>
    {/* values stay numbers: $pageSize * 2 works */}
    <Field label="Products per page"><Select bind:value={$pageSize} options={sizes} placeholder={false} /></Field>
    <Field label="Ships from"><Select bind:value={$country} options="Germany, Netherlands, Turkey" placeholder="Choose…" /></Field>
    <p>Up to {$pageSize * 2} products on two pages</p>
  </div>;
}
```

## Accessibility and keyboard

It is a native select, so everything works as on any web page: Tab focuses it, Space / Enter or Alt+↓ opens it, arrow
keys and typing the first letters move through the options, and screen readers announce the label from the Field and
the chosen option. Disabled options are announced and skipped.

## Common mistakes

- Expecting `FormData` to give back your typed value: a native form submits the option's value as text (a number as
  `"25"`, an object as its JSON, the empty option as `""`), so convert it back, or read the bound value.
- `placeholder={false}` with a `null` starting value: nothing is shown as chosen and nothing is written until the
  person picks; give a starting value.
- Expecting a read-only select to stay focusable: `readonly` disables it; show the value as text when it must be read
  and copied.
- Two options with the same value: only the first can be shown as chosen.
