# Metronome

A metronome with a Knob for the tempo, nudge buttons and tap tempo, time signatures from 2/4 to 9/8 with their
groupings (aksak 9/8 is 2+2+2+3), accents, subdivisions, sound on or off, a speed trainer and a count-in. Clicks are
scheduled ahead on the audio clock (`march/studio/clock`); the swinging pendulum and the beat dots follow the same clock
on the motion engine. Reduced motion (or `motion={false}`) shows the dots only.

```tsx
<Metronome bind:bpm={$bpm} signature="9/8" subdivision={2} />
<Metronome bpm={90} trainer={{ every: 4, step: 5, max: 140 }} countIn={1} voice={(level, time) => kit.click(level, time)} />
const { downbeat, done } = countIn(audioContext(), { bars: 1, bpm: 100 }); recorder.startAt(downbeat);
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `bpm` | `number` | `120` | tempo (`bind:bpm`) |
| `onChange` | `(bpm) => void` | | tempo changed (knob, tap, trainer) |
| `min` / `max` | `number` | `20` / `300` | tempo range |
| `signature` | `string` | `"4/4"` | 2/4, 3/4, 4/4, 5/8, 6/8, 7/8, 9/8 (others work too) |
| `grouping` | `number[]` | the signature's first | beat groups, e.g. `[2, 2, 2, 3]` |
| `accents` | `(0 \| 1 \| 2)[]` | from the grouping | own accent per beat |
| `subdivision` | `1 \| 2 \| 3 \| 4` | `1` | clicks per beat |
| `sound` | `boolean` | `true` | sound at start; false: a silent, visual metronome |
| `clickSound` | `"wood" \| "beep" \| "click"` | `"wood"` | the built-in click (march/afx's metronome sounds) |
| `voice` | `(level, time) => void` | the built-in click | own click (level 2, 1, 0 or "sub") |
| `context` | `ClockContext \| null` | march/audio's shared context | null: silent wall clock |
| `visual` | `"both" \| "pendulum" \| "dots"` | `"both"` | |
| `countIn` | `number` | `0` | bars before bar 1 |
| `trainer` | `{ every, step, max? }` | | raise the tempo every N bars |
| `onBeat` | `(beat, bar, time) => void` | | each beat (bar < 0 while counting in) |
| `onPlay` | `(playing) => void` | | |
| `parts` | `{ knob, nudge, tap, readout, marking, signature, grouping, subdivision, sound, play, pendulum, dots }` | all on | |
| `labels` | `{ metronome, tempo, slower, faster, tap, signature, grouping, subdivision, sound, play, stop, bpm, beat(b, n) }` | translated | |
| `motion` | `boolean \| "none"` | `true` | pendulum swing and beat pop |
| `pop` | `false \| (el, level) => void` | a pop | the beat effect of a dot |
| `class` | class value | | |

Helpers: `countIn(ctx, { bars, bpm, signature, voice, at })` → `{ downbeat, done, cancel }`, `clickVoice(ctx, volume, sound)`,
`beatAccents(beats, grouping)`, `parseSignature("7/8")`, `tempoMarking(bpm)`, `METER_GROUPINGS`.

## Accessibility

A `group` named "Metronome". The tempo Knob is a `slider` (arrows, Page keys, Home / End) spoken in BPM; the nudge
buttons, Tap, the signature, grouping and subdivision pickers (radio groups) and the sound and play toggles
(`aria-pressed`) have their names. The current beat is kept in a quiet status text ("Beat 2 of 4", not announced on
every beat). Reduced motion: no pendulum, the dots still light.

## Composed of

Knob, IconButton, Button, Segmented; the music clock (`march/studio/clock`).
