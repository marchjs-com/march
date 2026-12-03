# AdjustSlider

The slider of a photo editor. It fills from the neutral point (0 for exposure or contrast, so −30 fills to the left and
+30 to the right), paints its track when the scale is a colour (temperature, tint, hue, saturation, light or your own
stops), shows the signed value with its unit (+12, −0.50 EV) and goes back to the neutral value on a double-click, on
Delete / Backspace or with its reset button. `onChange` runs on every move (a cheap preview), `onCommit` once when the
move ends: the pointer is released or the key comes up (the full-resolution render).

```tsx
<AdjustSlider label="Exposure" bind:value={$ev} min={-5} max={5} step={0.01} unit="EV" onCommit={renderFull} />
<AdjustSlider label="Temperature" bind:value={$temp} gradient="temperature" />
<AdjustSlider label="Vignette" bind:value={$vig} min={0} max={100} unit="%" parts={["label", "value"]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | number | the default | |
| `min`, `max`, `step` | number | `-100`, `100`, `1` | the step also sets the decimals shown |
| `default` | number | `0` (or `min` when 0 is outside) | the neutral value of the reset |
| `centered` | boolean | neutral inside the range | fill from the neutral point instead of the start |
| `label` | string | — | visible name, also the accessible name |
| `unit` | string | — | "EV", "%", "°", "K"… (letters get a space) |
| `format` | `(v) => string` | signed number + unit | shown and spoken |
| `gradient` | `"temperature" \| "tint" \| "hue" \| "saturation" \| "light" \| string[]` | — | a painted track |
| `onChange` | `(v) => void` | — | every move |
| `onCommit` | `(v) => void` | — | release, key up, reset |
| `motion` | boolean | `true` | `false`: no fill glide, no value roll |
| `labels` | `{ reset }` | — | own texts ("Reset Exposure") |
| `parts` | boolean / `("label" \| "value" \| "reset")[]` | `true` | the head's parts |
| `readonly`, `disabled`, `class`, `id`, `name`, `aria-label` | | | |

`formatAdjust(v, { step, unit, signed, locale })` is the value text on its own (a true minus sign, locale decimals).

## Accessibility

A native range input (the Slider): arrows, Page Up / Down, Home / End; `aria-valuetext` speaks the value with its unit
("+0.50 EV"). Delete or Backspace resets. With the label part off, `label` still names the slider. The reset button
names what it resets and is disabled while the value is neutral. Right to left: the track and its paint are mirrored.

## Composed of

Slider (the input, its track and thumb), IconButton (reset); `play()` for the reset glide (motion engine, light path),
`still(props.motion)` for motion off and reduced motion.
