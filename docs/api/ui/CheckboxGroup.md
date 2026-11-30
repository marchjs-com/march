`CheckboxGroup` shows a list of options as checkboxes and lets the person tick any number of them: the days a course
runs, the topics to follow, the add-ons of a plan. Its value is an **array** of the values of the ticked options
(`["mon", "wed"]`). It draws every option with the same look as `Checkbox` (`classic`, `soft`, `chip`, `card`,
`toggle`), so a group of chips or of plan cards is one line of code.

## When to use

- Several options, any number may be chosen: **CheckboxGroup**.
- A single yes / no: **Checkbox**.
- Exactly one of a few options: **RadioGroup**, **Segmented** or **ChoicePicker**.
- Many options (more than about ten) or options loaded from a server: **Combobox** with `multiple` (or MultiSelect),
  which filters as you type and shows the picks as chips.

## How it works

The component runs once and returns a `<div role="group">`. Inside it, the option list is drawn by a function child that
reads `props.options`, so when the options change (a signal or a getter) the rows are drawn again; when only the value
changes, just each input's `checked` updates.

- `options` is normalised: an object array keeps `value`, `label`, `hint`, `icon`, `meta`, `disabled`; a plain array
  (`["a", "b"]`) uses each item as both value and label; a string `"Mon, Tue, Wed"` is split at commas.
- Ticking an option appends its value to the end of the array; unticking removes it. The array is in **click order**,
  not option order. Values are compared by identity or, for objects, by their JSON, so object values work.
- `disabled` or `readonly` disables every input; `disabled: true` on one option disables only that one.
- Each input gets its own id: the group's id (or the Field's) for the first, `<id>-1`, `<id>-2` … for the rest, and all
  share `name`.
- `colors="brand"` gives option *i* the next HADİ colour (orange, blue, green, purple, again); a list of colour tokens
  is used the same way. Without it, every option uses the current colour token (`m:color`).

## Props

- `value` / `bind:value` — the array of ticked values. Default `[]`.
- `options` — `[{ value, label, hint?, icon?, meta?, disabled? }]`, `[value]` or a comma-separated text. `hint`,
  `icon` and `meta` (a price, a badge) are shown in the `card` look; `hint` is also shown as small text in the others.
- `inline` — lay the options out in a row instead of a column.
- `variant`, `size`, `shape`, `icon`, `animate` — the look of every option, exactly as on `Checkbox`.
- `colors` — `"brand"` or an array of colour tokens, one per option in turn.
- `id`, `name`, `disabled`, `readonly`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onBlur`, `class` — the
  props every control takes. `invalid`, `aria-label` and `describedby` go on the group element.

## Events

`onChange(values)` with the whole new array after every tick; `onBlur` on each input.

## Example

```tsx
import { CheckboxGroup } from "march/ui";
import { Field } from "march/forms";
import { users, cloud } from "march/icons";

function CourseForm() {
  let $days: string[] = ["mon"];
  let $addons: string[] = [];
  return <>
    {/* a row of chips; each day takes the next brand colour */}
    <Field label="Days" group>
      <CheckboxGroup bind:value={$days} inline variant="chip" colors="brand" options="Mon, Tue, Wed, Thu, Fri" />
    </Field>
    {/* plan add-ons as cards with a description and a price */}
    <Field label="Add-ons" group>
      <CheckboxGroup bind:value={$addons} variant="card" options={[
        { value: "seats", label: "Extra seats", hint: "Up to 10 people", icon: users, meta: "$49" },
        { value: "backup", label: "Daily backup", hint: "Kept for 30 days", icon: cloud, meta: "$9" },
      ]} />
    </Field>
    <p>{$days.length} days, {$addons.length} add-ons</p>
  </>;
}
```

## Accessibility and keyboard

The wrapper is `role="group"`, named by the surrounding `Field` (use `<Field group>`, which labels the group rather
than one input) or by `labelledby` / `aria-label`. Every option is a real checkbox in its own `<label>`: Tab moves from
option to option, Space toggles. `invalid` sets `aria-invalid` on the group, and the Field's hint and error are linked
through `aria-describedby`.

## Common mistakes

- Mutating the array (`$days.push("fri")`): the signal does not see it. Assign a new array: `$days = [...$days, "fri"]`.
- Relying on the array's order: it follows the clicks. Sort it yourself if order matters
  (`order.filter((d) => $days.includes(d))`).
- Using a plain `<Field>` without `group`: the label then points at a single input instead of naming the whole group.
- Passing a comma-separated string when labels must differ from values: in `"Mon, Tue"` each part is both. Use objects.
