`pressedAttr(pressed)` turns a `pressed` prop into the value of the `aria-pressed` attribute. A toggle button (bold on /
off, "Wrap lines", a pinned state) must tell screen readers whether it is on, and it does that with
`aria-pressed="true"` or `"false"`. An ordinary button must carry no `aria-pressed` at all, or it would be announced as
a toggle that is off. `pressedAttr` encodes exactly that rule: `true` → `"true"`, `false` → `"false"`, `null` or
`undefined` → `null` (and `null` removes the attribute).

`Button` and `IconButton` use it for their `pressed` prop. It is an internal building block exported for component
authors; in app code pass `pressed={$on}` to Button or IconButton.

## Parameters

- `p` — a boolean, `null`, `undefined`, or an accessor / signal returning one of them. It is read with `val`, so a
  function is called.

## Returns

`"true"`, `"false"` or `null`. Wrap the call in a function (`() => pressedAttr(props.pressed)`) when you bind it to an
attribute, so it updates when the signal changes.

## Example

```tsx
import { pressedAttr } from "march/ui";

// a custom toggle tile with the same aria-pressed rule as Button
function ToggleTile(props: { pressed?: boolean; label: string; onToggle: () => void }) {
  return <button type="button" class="tile" aria-pressed={() => pressedAttr(props.pressed)} on:click={props.onToggle}>
    {props.label}
  </button>;
}
```

## Common mistakes

- Writing `pressed={false}` on a button that is not a toggle: `false` still produces `aria-pressed="false"`. Leave the
  prop out for a plain button.
- In plain code, `h("button", { "aria-pressed": pressedAttr(on) })` reads the signal once. Pass
  `() => pressedAttr(on)` instead (compiled JSX makes such an expression live for you).
