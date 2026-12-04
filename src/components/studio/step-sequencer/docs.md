# StepSequencer

A drum machine: one row per instrument (name, colour, mute, solo, volume) and 8–32 steps per pattern, four patterns
A–D that can chain, a velocity per step and optionally a chance and ratchets. It plays on `march/studio/clock`, so every
hit is scheduled ahead on the audio clock with its exact time, and makes no sound itself: your `voice(row, time,
velocity)` plays the kit. The whole machine is plain JSON (`bind:pattern`).

```tsx
<StepSequencer bind:pattern={$beat} voice={(row, time, v) => kit.play(row.id, time, v)} />
<StepSequencer preset="Aksak 9/8" lanes={["velocity", "chance", "ratchet"]} context={ctx} onStep={(i) => console.log(i)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `pattern` | `SequencerData` | empty kit | the machine (`bind:pattern`): bpm, swing, division, tracks, patterns A–D, current, chain |
| `onChange` | `(data) => void` | | every edit |
| `preset` | `string` | | start from a built-in pattern when no `pattern` is given |
| `tracks` | `SeqTrack[]` | kick, snare, clap, closed hat, open hat, tom, rim | rows of an empty machine |
| `voice` | `(row, time, velocity) => void` | | makes the sound (time on the audio context) |
| `context` | `ClockContext` | march/audio's shared context | the clock to schedule on; none: silent |
| `engine` | `{ context?, voice? }` | | both in one |
| `onStep` | `(step, time, hits) => void` | | each played step |
| `onPlay` | `(playing) => void` | | started / stopped |
| `lanes` | `("velocity" \| "chance" \| "ratchet")[]` | `["velocity"]` | the lanes under the grid |
| `parts` | `{ play, tempo, tap, swing, patterns, chain, length, presets, copy, clear, random, lane, volume, mute, solo, playhead }` | all on | |
| `labels` | `{ sequencer, play, stop, tempo, tap, swing, pattern, chain, length, presets, copy, paste, clear, random, mute, solo, volume, velocity, chance, ratchet, lane, step(n) }` | translated | |
| `motion` | `boolean \| "none"` | `true` | hit pop and playhead glide |
| `hit` | `false \| (el, velocity) => void` | a pop | the hit effect of a step |
| `random` | `() => number` | `Math.random` | chance and random fill |
| `class` | class value | | |

Helpers: `euclid(pulses, steps, rotate)`, `parseSteps("X.x.o")`, `emptySequence(tracks, length, bpm)`,
`SEQUENCER_PRESETS` (Four on the Floor, Breakbeat, Boom Bap, Trap, Halay 2/4, Çiftetelli 8/8, Aksak 9/8, Karşılama
9/8), `DEFAULT_TRACKS`.

## Accessibility

The steps are a `grid` of `row`s (each with a `rowheader`) and `gridcell`s holding toggle buttons (`aria-pressed`, a
label with the row, the step and the velocity). One Tab stop: arrows move (mirrored in right-to-left text), Home / End
go to the row's ends (Ctrl: the grid's), Space / Enter toggle, Shift+Enter makes an accent, Shift+↑ / ↓ change the lane
value (velocity, chance or ratchet) of the step, Delete clears it. Pressing a step and dragging paints the same value
across steps. Mute, solo, volume and every toolbar control have their own names. Reduced motion: no pop, no glide.

## Composed of

IconButton, Button, Menu, NumberInput, Slider, Segmented, Knob; behaviors `pointerDrag`, `track`, `moveCursor`; the
music clock (`march/studio/clock`).
