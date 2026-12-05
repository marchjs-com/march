# FieldReset

The small "reset to default" button beside one field. It shows only while the field's value differs from its default
(structural equality from `core/equal.ts`: objects by content, `null`, `undefined` and `""` equal), its tip names the
default ("Reset to: Light"), and a press puts the default back with a short spin of its icon. With `undo` a toast
offers to take the reset back. While the value is the default the button keeps its room (`reserve`), so rows never
move as it comes and goes.

```tsx
import { FieldReset } from "march/settings";
import { Select } from "march/ui";

const themes = [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]
let $theme = "dark"
<div sx={{ flex: "row", gap: 1 }}>
  <Select aria-label="Theme" options={themes} bind:value={$theme} />
  <FieldReset bind:value={$theme} defaultValue="light" label="Theme" options={themes} undo />
</div>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | any / accessor / signal | | the field's value |
| `defaultValue` | any / accessor | | the button shows while the value differs from it |
| `onReset` | `(value, previous) => void` | | after a reset (`onChange` gets the new value too) |
| `label` | string | | the field's name: "Reset Theme to default", and the toast |
| `options` | options | | the tip shows the default's label ("Light", not "light") |
| `format` | `(value) => string` | | your own text of the default in the tip |
| `equals` | `(a, b) => boolean` | structural | when value and default count as equal |
| `undo` | boolean | `false` | a toast offers Undo after a reset |
| `target` | element / id | the field beside it | where focus goes after a reset (the button hides) |
| `reserve` | boolean | `true` | keep the button's room while hidden; `false`: `hidden` |
| `size` | `xs` · `sm` · `md` | `xs` | |
| `disabled` | boolean | | |
| `icon` | icon | ↺ | your own icon |
| `motion` | `spin` · `none` · `false` · `(icon) => playback` | `spin` | the icon's turn on reset |
| `labels` | `{ tip(text), name(field), done(field), undo, on, off, empty }` | translated | every text |
| `class` | | | |

## Accessibility

A real button named "Reset Theme to default" (`labels.name`); its tip ("Reset to: Light") is the native title. While
the value is the default it is out of the tab order and hidden from screen readers (`aria-hidden`, `tabindex="-1"`),
so nobody lands on a button that does nothing. A press with the keyboard moves focus to the field beside it (or
`target`), because the button goes away. The spin is decorative: reduced motion or `motion={false}` resets without it.
The Undo toast is announced by the toast stack.

## Composed of

IconButton (the button), Toast (the Undo offer).
