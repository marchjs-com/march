# Knob

A rotary control for values you turn rather than slide: gain, balance, EQ bands, filter cut-off, a timer. Drag up (or
toward the inline end) to raise it, or around it with `drag="circular"`; the wheel and the keys work too, Shift is
finer, and a double click resets it to `default`. `bipolar` draws the arc from the centre (balance, ±dB).

```tsx
<Knob bind:value={$gain} min={-12} max={12} step={0.5} bipolar label="Gain" format={(v) => `${v > 0 ? "+" : ""}${v} dB`} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | number | `default` | |
| `min`, `max`, `step` | number | `0`, `100`, `1` | keys move one `step` (Shift ten), Page keys a tenth of the range |
| `default` | number | centre when bipolar, else `min` | what a double click, Delete or Backspace resets to |
| `bipolar` | boolean | `false` | the arc grows from 0 (or the middle of the range) |
| `sweep` | number | `270` | degrees from `min` to `max` |
| `size` | `"sm"` / `"md"` / `"lg"` / px | `"md"` | 40 / 56 / 80 px |
| `color` | ColorToken | primary | arc and pointer colour (`m:color` works too) |
| `label` | text / node | — | under the knob; also its accessible name |
| `format` | `(v) => node` | the number | text of the value under the knob |
| `showValue` | boolean | `true` | `false` removes the value |
| `valueText` | `(v) => string` | `format` when it gives text | spoken value (`aria-valuetext`) |
| `ticks` | number / boolean | `0` | tick marks around the dial (`true` = 11); ticks inside the arc light up |
| `arc` | boolean | `true` | `false` hides the arc and its track |
| `pointer` | `"line"` / `"dot"` / `false` / node | `"line"` | the mark on the cap |
| `drag` | `"linear"` / `"circular"` | `"linear"` | how a drag turns it |
| `sensitivity` | number | `200` | px of linear drag for the whole range |
| `wheel` | boolean | `true` | the wheel turns it (a fiftieth of the range a notch; Shift one step) |
| `motion` | `false` / `"none"` | on | the cap glides on a spring; off: it jumps (reduced motion always jumps) |
| `roleDescription` | string | `"knob"` | spoken role name |
| `onCommit` | `(v) => void` | — | once a change is finished (drag released, key, wheel, reset) |
| `class`, `id`, `name`, `disabled`, `readonly`, `invalid`, `aria-label`, `labelledby`, `describedby` | | — | the props every control takes; `name` adds a hidden input for forms |

```tsx
<Knob bind:value={$pan} min={-1} max={1} step={0.01} bipolar size="sm" label="Pan" format={(v) => (v === 0 ? "C" : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)} />
<Knob bind:value={$minutes} max={60} ticks={13} drag="circular" pointer="dot" size="lg" color="brand-orange" label="Timer" />
```

## Accessibility

`role="slider"` with `aria-valuemin` / `max` / `now`, `aria-valuetext` from `valueText` (or a text `format`) and
`aria-roledescription="knob"`. Arrows move a step (Shift ten), Page Up / Down a tenth, Home / End the ends, Delete
resets; left and right swap in right-to-left text. Its name comes from `label`, a surrounding Field or `aria-label`.
Disabled: `aria-disabled` and out of the tab order; read-only: `aria-readonly`, nothing changes.

## Composed of

Nothing: an SVG arc, a cap and the drag behavior's `track`.
