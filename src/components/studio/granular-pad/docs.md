# GranularPad

Play a sound as a cloud of tiny grains. An XY pad over the sound's waveform picks where the grains are read (across)
and how many there are (up, 1–80 per second); freeze holds the read head; knobs set grain size, pitch, stereo spread
and scatter. A particle view draws every grain as it sounds. Without a `buffer` it plays a warm pad tone synthesized on
the spot, so it works with no file at all.

```tsx
<GranularPad bind:params={$grains} />
<GranularPad buffer={voiceBuffer} particles={false} labels={{ title: t`Texture` }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `params` | `{ grainSize, density, spread, pitch, position, freeze, cloud, volume }` | `GRANULAR_DEFAULTS` | `bind:params` |
| `onChange` | `(params) => void` | | every change |
| `buffer` | `AudioBuffer` | a synthesized pad tone | the source sound |
| `particles` | `boolean` | `true` | the particle view |
| `knobs` | `boolean` | `true` | size, pitch, spread and scatter knobs |
| `freeze` | `boolean` | `true` | the freeze switch |
| `motion` | `boolean` / `"none"` | on | particles and knob glide; reduced motion: no particles |
| `context` | `() => BaseAudioContext` | march/audio's shared context | |
| `labels` | `{ title, pad, padRole, play, stop, freeze, grainSize, pitch, spread, cloud, valueText(position, density) }` | translated | every text |
| `onPlay` / `onStop` | callbacks | | |
| `class` | class value | | |

`densityAt(y)` and `heightOf(density)` convert between the pad's height (0–1) and grains per second.

## Accessibility

The pad is a `slider` (`aria-roledescription` "XY pad") whose value is the read position; its spoken value says both
("Position 30 %, 18 grains per second"). Left / Right move the position (mirrored in right-to-left text), Up / Down the
density, Shift ten times as far, Home / End jump to the ends. Play is a pressed toggle button, freeze a `switch`, each
knob a `slider`. The particle canvas is decorative.

## Composed of

Waveform (the sound under the pad), Knob, Toggle (freeze), IconButton (play / stop); the drag behavior (`track`,
`arrowStep`); march/studio/sounds (`granular`, `padTone`).
