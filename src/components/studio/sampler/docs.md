# Sampler

A 4×4 pad instrument over the `march/studio` sampler. Every pad holds a sound: the built-in kit (kick, snare, clap,
hats, toms, rim, cowbell, shaker, crash, a chord stab, a bass, zap, blip), rendered at runtime with an
OfflineAudioContext (no files, no network), or a file dropped on the pad or loaded with the Load button. Pads play on
press (velocity from how near the centre they are hit), from the computer keyboard and with the arrow keys + Enter.
The selected pad is edited below: trim start and end on its Waveform, gain, pitch, one-shot / gate / loop and a choke
group. In keys mode the selected pad plays chromatically on a PianoKeys.

```tsx
<Sampler bind:pads={$pads} onHit={(i, v) => console.log(i, v)} />
<Sampler engine={sampler(ctx, { destination: mixer.input })} mode="keys" parts={["keys", "editor"]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `pads` / `bind:pads` | `SamplerPad[]` | `DEFAULT_PADS` (the kit) | `{ id, label?, sound?, gain?, pitch?, start?, end?, mode?, choke?, color? }` |
| `onPadsChange` | `(pads) => void` | | every edit |
| `onHit` | `(index, velocity) => void` | | a pad (or a key in keys mode) was played |
| `engine` | `Sampler` (march/studio/synth) | made on the first hit | your own engine (routing, recording) |
| `buffers` | `{ padId: AudioBuffer }` | | sounds you already have |
| `kit` | `boolean` | `true` | render the built-in kit once the sampler is on screen |
| `mode` | `"pads"` / `"keys"` | `"pads"` | keys: the selected pad on a keyboard (a switch is shown with the `mode` part) |
| `parts` | `boolean` / `("editor" \| "mode" \| "keys")[]` | all | |
| `computerKeys` | `boolean` | `true` | 1–4 / Q–R / A–F / Z–V while focused |
| `global` | `boolean` | `false` | computer keys anywhere (never while typing in a field) |
| `keyHints` | `boolean` | `true` | the key letter on each pad |
| `labels` | `SamplerLabels` | translated | every text, kit sound names (`sounds`) included |
| `motion` | `false` / `"none"` / preset | on | pad hits, knobs, keys |
| `hitMotion` | `(pad, velocity) => void` / `false` | scale + glow ripple | your own hit effect |
| `color` | color token | accent | |
| `disabled` / `readonly` | `boolean` | | no playing and editing / no editing |
| `class` | class value | | |

`DEFAULT_PADS` and `PAD_KEYS` are exported; `kitBuffers(ctx)` (march/studio/synth) renders the kit on its own.

## Accessibility

A `group` named "Sampler"; the pads are a group of buttons named by their sound, the selected one marked with
`aria-current`. One Tab stop: arrow keys move in the 4×4 grid, Home / End jump, Enter / Space play the focused pad
(gate pads while held). Dropping a file is never the only way: the Load button opens a file picker, and a loaded file
is announced. The trim handles are sliders (Left / Right 10 ms, Shift 100 ms, Home / End). The pad grid is laid out
left to right on every page, like the keys that play it. Reduced motion: no hit animation.

## Composed of

Waveform, Knob, Segmented, ChoicePicker, Button, PianoKeys; the drag (`track`, `arrowStep`), dropzone and list-nav
(`moveCursor`) behaviors; `sampler()` and `kitBuffers()` from march/studio/synth.
