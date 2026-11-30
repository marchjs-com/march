`Toggle` is an on / off switch for a setting that takes effect immediately: notifications on, dark mode, a feature
flag, "show archived items". It renders a `<button role="switch">` with a thumb that slides to the inline end when on
(mirrored in right-to-left pages) and a track that takes the colour token when on, wrapped in a `<label>` together with
its text, so clicking the text flips it too. A `tristate` mode adds a third, "not set" position for settings where
unset is different from off.

## When to use

- A setting that applies the moment it is flipped: **Toggle**.
- A choice that is confirmed later with a Save or Submit button (accept the terms, include in the export):
  **Checkbox**; people read a switch as "this happens now".
- Several on / off options in a list: a **CheckboxGroup**, or a Toggle per row in a settings list.
- One of several states (Off / Low / High): **Segmented** or **RadioGroup**.
- A toolbar button that stays pressed (Bold): a **Button** with `pressed`.

## How it works

The component runs once and returns a `label.m-switch-wrap` holding the switch button and, when given, the label text.

- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start. Default `false`; `null` with
  `tristate`. A click (or Space / Enter, which a button turns into a click) writes the next value and calls
  `onChange(next)`.
- **Two states.** `role="switch"` with `aria-checked="true"` / `"false"`; each click flips the boolean.
- **Three states** (`tristate`). Screen readers have no three-state switch, so the button becomes `role="checkbox"`:
  `aria-checked="mixed"` and the thumb in the middle while `null`. Clicks cycle not set → on → off → not set.
- `disabled` and `readonly` both disable the button.
- Inside a `<Field>` the button takes the field's id and `aria-describedby`; usually a Toggle carries its own `label`
  instead of a Field.

## Props

- `value` / `bind:value` — `boolean` (`boolean | null` with `tristate`).
- `onChange` — `(value) => void`.
- `label` — text or node next to the switch; `children` is used when `label` is not given.
- `tristate` — on / off / not set.
- `disabled`, `readonly` — not clickable.
- Common control props: `id`, `name`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`, `onBlur`, `class`
  (on the wrapping label). Colour of the "on" track comes from `m:color`.

## Events

`onChange(value)` after every click or Space / Enter press.

## Example

```tsx
import { Toggle } from "march/ui";

function NotificationSettings(props: { save: (key: string, on: boolean | null) => void }) {
  let $push = true;
  let $digest = false;
  // null = follow the workspace default, true / false = override it
  let $sound: boolean | null = null;
  return <ul class="settings">
    <li><Toggle bind:value={$push} label="Push notifications" onChange={(v) => props.save("push", v)} /></li>
    <li><Toggle bind:value={$digest} disabled={!$push} onChange={(v) => props.save("digest", v)}>
      Daily digest <small>sent at 08:00</small>
    </Toggle></li>
    <li><Toggle bind:value={$sound} tristate label={$sound === null ? "Sound (workspace default)" : "Sound"}
      onChange={(v) => props.save("sound", v)} /></li>
  </ul>;
}
```

## Accessibility and keyboard

A native `<button>` with `role="switch"` and `aria-checked`: Tab focuses it, Space or Enter flips it, and screen readers
announce it as a switch that is "on" or "off" together with its label (the wrapping `<label>` names it). With
`tristate` it is announced as a checkbox that can be "mixed". Without visible text, give `aria-label`.

## Common mistakes

- Using a Toggle in a form that is saved later: people expect the change to apply at once; use a Checkbox there.
- Writing the label as a sibling outside the component: it is no longer clickable or tied to the switch; pass `label`
  or children.
- Expecting `null` without `tristate`: a two-state Toggle treats `null` as off and writes `true` on the next click.
- Changing the label text to say the state ("On" / "Off"): the switch already announces its state; label the setting.
