# Synth

The instrument panel over the `march/studio/synth` engine: a preset picker, up to three oscillators (wave, level,
octave, detune, unison, spread), the filter (type, cutoff, resonance, envelope amount, key tracking), the amp and
filter envelopes drawn as curves with draggable handles, the LFO (wave, target, rate or tempo sync, depth), the master
(gain, glide, poly / mono, voices) and a PianoKeys to play it. The patch is plain JSON; the engine is made on the first
note (no AudioContext before a gesture, none at all without Web Audio) or handed in with `engine`.

```tsx
const $patch = PRESETS["Warm Pad"];
<Synth bind:patch={$patch} />
<Synth engine={synth(ctx, PRESETS["Pluck"], { destination: mixer.input })} parts={["presets", "filter", "keys"]} midi />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `patch` / `bind:patch` | `SynthPatch` / partial | the first preset | the sound, as JSON |
| `onPatchChange` | `(patch) => void` | | every change, with the full patch |
| `engine` | `Synth` (march/studio/synth) | made on the first note | your own engine (routing, recording) |
| `presets` | `{ name: patch }` / `false` | the built-in six | the preset picker's sounds |
| `midi` | `boolean` / accessor | `false` | play from MIDI keyboards (the browser asks); CC 1 → LFO depth, CC 74 → cutoff |
| `parts` | `boolean` / `SynthPart[]` | all | `presets`, `oscillators`, `filter`, `envelopes`, `lfo`, `master`, `keys` |
| `keys` | PianoKeys props / `false` | C3–E5, computer keys on | the keyboard |
| `scope` | node / `(output) => node` / `false` | | a slot for a visual of the sound (an Oscilloscope given the engine's output) |
| `onNoteOn` / `onNoteOff` | `(note, velocity?) => void` | | notes played on the keys or by MIDI |
| `labels` | `SynthLabels` | translated | every text: sections, knobs, waves, modes, MIDI status |
| `motion` | `false` / `"none"` / preset | on | knob glide and key motion |
| `color` | color token | accent | |
| `disabled` / `readonly` | `boolean` | | no playing and editing / no editing |
| `class` | class value | | |

Built-in presets: Warm Pad, Bright Lead, Sub Bass, Pluck, Glass Keys, Retro Square (`PRESETS` in march/studio/synth).

## Accessibility

A `group` named "Synth" with a group per section. Every number is a Knob (`slider`, arrows, Page keys, Home / End,
Delete resets), choices are Segmented / ChoicePicker radio groups. The envelope handles are sliders too: Left / Right
change the time (10 ms, Shift 100 ms), Up / Down on the decay handle set the sustain level; the value is spoken in ms
or s. The keyboard is a PianoKeys (one Tab stop, arrows, Enter plays; computer keys while focused). MIDI status is a
`status` region. Reduced motion: knobs jump, keys do not move.

## Composed of

Knob, Segmented, ChoicePicker, Button, IconButton, PianoKeys; the drag behavior (`track`, `arrowStep`) for the
envelope handles; `synth()` and `midiInput()` from march/studio/synth.
