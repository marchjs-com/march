# Mixer

The mixing console of a studio: one MixerStrip per sound track (in track order, with the track colours), the bus
strips and a wider master strip with a limiter toggle that stays in view while the strips scroll sideways. Every change
goes through the studio (`updateTrack`, `patch` of buses / master) and a fader or knob drag is one undo step. With an
`audioEngine` (march/studio/audio) the meters are live and drags are heard while they move.

```tsx
const s = studio(project), engine = audioEngine(s, { effects: afxEffects })   // march/studio/audio
<Mixer studio={s} engine={engine} width="narrow" onInsertClick={(target, i, ref) => openPicker(target, i, ref)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `studio` | `Studio` | | tracks, buses, master |
| `engine` | `AudioEngine` | | live meters, drag preview |
| `width` | `"wide"` / `"narrow"` | `"wide"` | strip width |
| `sends` | `boolean` | `true` | send knobs |
| `inserts` | `boolean` | `true` | insert slots |
| `buses` | `boolean` | `true` | bus strips |
| `master` | `boolean` | `true` | master strip |
| `show` | `{ meter, pan, arm, readout, … }` | all | strip parts |
| `filter` | `(track) => boolean` | audio and video tracks | which tracks get a strip |
| `insertName` | `(ref) => string` | `ref.id` | slot text |
| `onInsertClick` | `(target, index, ref \| null) => void` | | open an effect picker |
| `labels` | object | translated | every text (strip texts too) |
| `motion` | `boolean` / `"none"` | on | |
| `motions` | `{ press?, solo? }` | | replace or switch off strip motions |
| `class` | class value | | |

## Accessibility

A `region` named "Mixer" with a "Tracks" and a "Buses" group; each strip is a group named after its channel (see
MixerStrip). Tab walks through a strip's controls and on to the next strip; the toggles of a strip are one Tab stop with
arrow keys. Ctrl + Left / Right (Home / End) jumps to the same control of the neighbouring strip (mirrored in
right-to-left text).

## Composed of

MixerStrip.
