`RadioGroup` shows a set of options of which exactly one can be chosen: a shipping method, a plan, a T-shirt size, a
notification frequency. Every option stays visible, so the person can compare them before choosing, and the value you
get is the chosen option's own value (a string, a number, an object). It uses real `<input type="radio">` elements for
keyboard and screen reader behaviour and draws its own box next to each one, with five looks: classic radio dots, soft
tinted boxes, chips, large cards with a title, a description and a price, or joined segments.

## When to use

- One choice among 2–7 options that should all be seen: **RadioGroup**.
- A compact switch between 2–5 short options in a toolbar or header (List / Grid): **Segmented**.
- Many options, or space is tight: **Select** (native picker) or **Combobox** (searchable).
- Several choices allowed: **CheckboxGroup**.
- A single on / off: **Toggle** or **Checkbox**.
- Choices inside a popover with icons and hints, not in a form: **OptionList**.

## How it works

The component runs once and returns a `div` with `role="radiogroup"`. The option list is drawn from `options` and
redrawn when it changes (it may be an accessor). Each option is a `label.m-check` holding a visually hidden native
radio, the drawn box and the text, so clicking anywhere on the option selects it.

- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; default `null` (nothing chosen).
  Choosing an option writes `option.value` with its type kept. An option counts as chosen when it is `===` the value,
  or, for objects, when both serialise to the same JSON.
- **Options.** `["S", "M", "L"]` (each value is its label), `[{ value, label, hint?, icon?, meta?, disabled? }]`, or a
  comma-separated text `"S, M, L"`. `hint` is a second line; `icon` and `meta` (a price, a badge) are drawn only by the
  `card` variant.
- **Name and ids.** All radios share one `name` (yours, else the group's id) so the browser treats them as one group.
  The first radio gets the Field's id, so `<label for>` reaches it.
- **Look.** `variant`, `size`, `colors` and `animate` come from the shared choice styles. The dot springs in, the card's
  tick badge strokes in; `prefers-reduced-motion` or `animate={false}` makes it instant.

## Props

- `value` / `bind:value` — the chosen option's value, default `null`; `onChange(value)` on each choice.
- `options` — see above; required in practice.
- `inline` — lay the options out in a row instead of a column.
- `variant` — `"classic"` (default), `"soft"`, `"chip"`, `"card"`, `"segmented"` (joined buttons, the chosen one
  filled) or `"toggle"`.
- `size` — `"sm"`, `"md"` (default), `"lg"`: box, padding and text size.
- `shape` — corner shape for `chip`, `toggle`, `segmented` and `card` (`"square"`, `"rounded"`, `"circle"`); radio dots
  are always round.
- `colors` — `"brand"` (each option takes the next brand colour) or a list of colour tokens, one per option in turn.
- `animate` — `false` for no motion.
- Common control props: `id`, `name`, `disabled` (all options), `readonly` (shown, not changeable), `invalid`,
  `describedby`, `labelledby`, `aria-label`, `onBlur`, `class`.

## Events

`onChange(value)` when the person picks an option (click, Space, or an arrow key, which moves and selects at once).

## Example

```tsx
import { RadioGroup, Field } from "march/ui";

const plans = [
  { value: "free", label: "Free", hint: "1 project, community support", meta: "€0" },
  { value: "pro", label: "Pro", hint: "Unlimited projects, e-mail support", meta: "€12 / month" },
  { value: "team", label: "Team", hint: "Shared workspaces and roles", meta: "€30 / month", disabled: true },
];

function Checkout() {
  let $plan = "pro";
  let $size: string | null = null;
  return <div>
    {/* group: the Field label names the whole group */}
    <Field label="Plan" group><RadioGroup bind:value={$plan} variant="card" options={plans} /></Field>
    <Field label="T-shirt size" group><RadioGroup bind:value={$size} inline options="S, M, L, XL" /></Field>
    <p>{$size ? `Size ${$size} on the ${$plan} plan` : "Choose a size"}</p>
  </div>;
}
```

## Accessibility and keyboard

A `role="radiogroup"` of native radios sharing one `name`, labelled by its Field (`aria-labelledby`, with `group` on
the Field) or `aria-label`; `aria-invalid` and `aria-describedby` come from the Field. Tab enters the group on the
chosen option (or the first) and leaves it with the next Tab; arrow keys move and select inside it. Disabled options
are skipped. The drawn boxes are decorative (`aria-hidden`).

## Common mistakes

- Wrapping the group in a Field without `group`: the label then points at the first radio only; add `group`.
- Expecting `FormData` to give back your typed value: a native form submits the option's value as text (a number as
  `"25"`, an object as its JSON), so convert it back, or read the bound value (or use March's Form).
- Passing a new object for `value` that differs slightly from the option's object: it is matched by JSON, so key order
  and extra fields matter; prefer ids as values.
- Using RadioGroup for a yes / no setting that applies at once: a Toggle says that better.
