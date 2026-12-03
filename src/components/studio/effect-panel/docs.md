# EffectPanel

The controls of one audio effect (march/afx) or video filter (march/vfx), built from its definition: a Slider per
number with its value and unit beside it ("-18 dB", "40 %"), a ChoicePicker per choice, a Toggle per switch, a
ColorInput per colour, two sliders (X, Y) per point and a TextInput per text param. A dot marks a param moved away from
its default; a double click on a row (or "Reset all") glides it back. The rows rise in when the panel opens. Its value
is one step of a chain (`{ type, params }`), so it edits a step of an EffectChain or a single effect on its own.

```tsx
<EffectPanel kind="audio" bind:value={$step} />          // $step = compressor({ threshold: -20 })
```

The effect's module must be loaded (it registers its definition); until then the panel says it is loading. Show only
some params, in your order, or give a param your own control:

```tsx
import { vhs } from "march/vfx/filters/vhs";

let $filter = vhs();
<EffectPanel kind="video" bind:value={$filter} only={["tracking", "noise", "bleed"]} layout="list" />
<EffectPanel kind="audio" bind:value={$eq} custom={{ bands: (c) => <MyCurve value={c.value()} onChange={c.set} />, output: false }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `FxStep` | `{ type: "", params: {} }` | the step: `{ type, params }` (params missing from it show their defaults) |
| `kind` | `"audio"` / `"video"` | `"audio"` | which engine the step belongs to |
| `only` | `string[]` | every param with a control | the params shown, in this order |
| `custom` | `{ [param]: (c) => node \| false }` | — | your own control (`c`: `key`, `spec`, `value()`, `set(v)`, `label`, `def`) or `false` to hide it |
| `layout` | `"grid"` / `"list"` | `"grid"` | two columns where the panel is wide enough, or one per row |
| `reset` | boolean | `true` | the "Reset all" button (double click resets a row either way) |
| `description` | boolean | `true` | the effect's description above the controls |
| `labels` | `{ reset, empty, param(key, spec), value(v, spec) }` | English through t`` | every text: a param's name and its value text too |
| `motion` | boolean / `() => boolean` | `true` | rows rise in, reset glides; `false` (or reduced motion): they jump |
| `disabled`, `readonly` | boolean | `false` | the controls are locked |
| `class`, `onChange` | | — | `onChange(step)` gets a new step object (chains compare by identity) |

A param's control comes from its spec: `kind: "choice"`, `"bool"`, `"color"`, `"point"`, `"text"`, or a number with
`min` / `max` (`step`, `unit`, `centered` for a ramp from the middle). Params of kind `data` or `media` (EQ bands, an
impulse response) have no built-in control: give them one with `custom`.

## Accessibility

A region named after the effect ("Compressor"). Every control is a native one named after its param: sliders say
their value with the unit (`aria-valuetext` "-18 dB"); a point's two sliders are "Position X" and "Position Y". The row
title tells that a double click resets; the "Reset all" button does the same from the keyboard. Locked panels disable
their controls. Reduced motion: no rise-in, a reset jumps to the default.

## Composed of

Slider (numbers, points), ChoicePicker (choices), Toggle (switches), ColorInput (colours), TextInput (text params),
Button (reset all).
