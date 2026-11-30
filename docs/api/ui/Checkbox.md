`Checkbox` is one yes / no choice with its label: "I accept the terms", "Remember me", the selection box in a table row.
The value is a boolean. What you see is a drawn box (the tick strokes in, the fill grows from the centre, it shrinks a
little when pressed), while the real `<input type="checkbox">` stays underneath for the keyboard, native forms and
screen readers. Five looks cover the usual designs: `classic`, `soft`, `chip`, `card` and `toggle`.

## When to use

- One independent on / off choice that takes effect when the form is saved: **Checkbox**.
- A setting that applies immediately (dark mode, notifications on): **Toggle** (an on / off switch) reads better.
- Several options where any number can be picked: **CheckboxGroup** (its value is an array).
- Exactly one of several options: **RadioGroup**, **Segmented** or **ChoicePicker**.
- A "select all" box above a list: Checkbox with `indeterminate` while only some rows are selected.

## How it works

The component runs once and returns a `<span>` wrapping a `<label>` with the input, the drawn box (`aria-hidden`) and
the label text. Because everything sits inside the `<label>`, clicking the text also toggles the box.

- `checked` follows the value live; the `indeterminate` property follows `props.indeterminate` live.
- On a change the new state is written through `bind:value` / `setValue` / `onChange`, and then the input is set back
  to the model. So if you control the value and refuse a change (you do not update the signal), the box does not flip.
- `disabled` **or** `readonly` makes the native input disabled: a read-only checkbox cannot be toggled or focused.
- With no `label`, no children and no `hint`, only the box is drawn (`m-choice-bare`), for a cell in a table or grid.
  This is decided once, when the component is created.
- Size, shape and look are classes (`m-choice-<variant>`, `m-choice-<size>`, `m-shape-<shape>`); colours come from the
  colour token, so `m:color="brand-green"` recolours the fill and the tick.
- Motion uses only transforms and strokes; `prefers-reduced-motion` makes it instant, `animate={false}` turns it off.

## Props

- `value` / `bind:value` — `true` when checked. Default `false`.
- `label` — the text or node beside the box. `children` is used when `label` is not given.
- `hint` — smaller text under the label; in the `card` look it is the card's description.
- `variant` — `"classic"` (default: rounded box), `"soft"` (tinted box, coloured tick), `"chip"` (a pill that fills
  when checked), `"card"` (a large card with title, description and icon, a tick badge in the corner), `"toggle"`
  (a button that is filled when on).
- `size` — `"sm"`, `"md"` (default), `"lg"`: box, padding and text together.
- `shape` — `"square"`, `"rounded"` or `"circle"`. Default `"rounded"` (a chip: `"circle"`); a card is never round.
- `icon` — an icon from `march/icons` drawn instead of the tick; in the `card` look it is also the card's icon.
- `indeterminate` — show a dash (the mixed state) instead of the tick. It does not change the value.
- `animate` — `false`: no motion.
- `onClick(e)` — the native click with its modifier keys (`e.shiftKey` for range selection in a list).
- `tabIndex` — tab order of the input; `-1` inside a grid that moves focus with the arrow keys.
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `labelledby`, `onFocus`,
  `onBlur`, `class` — the props every control takes. Inside a `Field` the id and the description come from the Field.

## Events

`onChange(checked)` after every toggle, `onClick(e)` with the raw mouse event, `onFocus` / `onBlur`.

## Example

```tsx
import { Checkbox } from "march/ui";
import { users } from "march/icons";

function Signup(props: { rows: { id: string }[] }) {
  let $terms = false;
  let $team = false;
  let $picked: string[] = [];
  const all = () => $picked.length === props.rows.length;
  return <form>
    <Checkbox bind:value={$terms} label="I have read the terms" required />
    {/* a card: title, description and an icon */}
    <Checkbox bind:value={$team} variant="card" label="Team plan" hint="Up to 10 people" icon={users} />
    {/* select-all box: the dash shows while only some rows are picked */}
    <Checkbox
      value={all()}
      indeterminate={$picked.length > 0 && !all()}
      aria-label="Select all rows"
      onChange={(on) => { $picked = on ? props.rows.map((r) => r.id) : []; }}
    />
  </form>;
}
```

## Accessibility and keyboard

It is a native checkbox inside its `<label>`: Tab reaches it, Space toggles it, the label is its accessible name, and
`indeterminate` is the native mixed state that screen readers announce. The focus ring is drawn around the visible box.
`invalid` sets `aria-invalid`. Without a visible label, give `aria-label`, or the box has no name.

## Common mistakes

- Reading the value as a string: it is a boolean, never `"on"`.
- Expecting `indeterminate` to turn `false` after a click: you own it; recompute it from your data.
- Passing a signal as `value={$x}` with no `bind:value` / `onChange` and expecting it to follow clicks: use
  `bind:value`, or update the signal in `onChange`.
- Using `readonly` for a fixed, checked box that should still be sent with a native form: it becomes `disabled`, and a
  disabled input is not submitted.
