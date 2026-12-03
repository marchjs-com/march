# SpeedControl

Playback speed from 0.25× to 4×: preset rates in a ChoicePicker (a Segmented row), fine steps with − / + and a slider
(0.05), a "preserve pitch" toggle and "smart speed" (skip silences; emitted, the engine applies it). Inline, or behind
a compact button that shows the rate ("1.25×") and opens the same panel in a popover. Keys `<` and `>` step through the
presets. Give it a `player` and it drives it; without one `bind:value`.

```tsx
<SpeedControl player={player} compact />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | MediaPlayer | — | reads `rate()` / `preservePitch()`, calls `setRate` / `setPreservePitch` |
| `value` / `bind:value` | number | `1` | the rate without a player |
| `presets` | number[] | `[0.5, 0.75, 1, 1.25, 1.5, 2]` | the rates offered (2–6 make a Segmented row) |
| `min`, `max`, `step` | number | `0.25`, `4`, `0.05` | range and fine step |
| `compact` | boolean | `false` | a "1.25×" button opens the panel in a popover |
| `fine` | boolean | `true` | `false` hides the − / slider / + row |
| `pitchToggle`, `smartToggle` | boolean | `true` | `false` hides that toggle |
| `preservePitch` / `bind:preservePitch`, `onPreservePitch` | boolean | `true` | keep the pitch while the rate changes |
| `smartSpeed` / `bind:smartSpeed`, `onSmartSpeed` | boolean | `false` | skip silences (the engine applies it) |
| `format` | `(rate) => string` | `"1.25×"` (locale digits) | text of a rate, shown and spoken |
| `keys` | boolean | `true` | `<` / `>` step through the presets while focus is inside |
| `labels` | `{ speed, title, presets, slower, faster, preservePitch, smartSpeed, smartHint }` | English through t`` | every text |
| `size` | `"sm"` / `"md"` | `"md"` | the compact button's size |
| `inverse` | boolean | `false` | on dark media: a light compact button |
| `color` | ColorToken | primary | |
| `motion` | `false` / `"none"` | on | the rate pops when it changes, the popover enters |
| `disabled`, `readonly`, `class`, `onChange` | | — | `onChange(rate)` |

```tsx
<SpeedControl bind:value={$rate} presets={[1, 1.5, 2, 3]} pitchToggle={false} />                  // a podcast
<SpeedControl player={player} bind:smartSpeed={$skip} onSmartSpeed={(on) => engine.skipSilence(on)} />
```

## Accessibility

A group named "Speed". The presets are a radio group (arrows move and pick), the slider a native range with
`aria-valuetext` "1.25×", − / + are named buttons (disabled at the ends), the toggles are switches. The compact button's
name says the rate ("Speed: 1.25×") and it opens a dialog popover (Escape closes, focus returns). `<` / `>` change the
rate from anywhere inside.

## Composed of

Button (compact trigger), IconButton (− / +), ChoicePicker (presets), Slider (fine), Toggle (preserve pitch, smart
speed), Popover (compact panel).
