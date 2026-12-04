# MixerStrip

One channel of a mixing console: name and colour, an LED meter, a dB fader with a unity mark, a pan knob, mute / solo /
record-arm toggles, send knobs, insert slots and a peak-hold readout. Give it values and callbacks (it works without a
studio), or bind it to a studio track, bus or the master: changes then go through studio operations, a drag is heard
live on the engine and lands as one undo step when released.

```tsx
<MixerStrip name="Vox" color="cat-2" volume={$vol} onVolumeChange={(v) => $vol = v} level={$level} />
<MixerStrip studio={s} track="vox" engine={engine} onInsertClick={(i, ref) => openPicker(i, ref)} />
<MixerStrip studio={s} master engine={engine} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `name` | `string` | bound name | channel name |
| `color` | token / CSS colour | bound colour | stripe, fader cap glow |
| `volume` | `number` (linear) | `1` | fader gain |
| `pan` | `number` −1…1 | `0` | pan |
| `muted` / `solo` / `armed` | `boolean` | | toggles |
| `sends` | `{ bus, name?, level, pre? }[]` | buses of the studio | send knobs |
| `inserts` | `EffectRef[]` | bound effects | insert slots |
| `insertName` | `(ref) => string` | `ref.id` | slot text |
| `insertSlots` | `number` | inserts + 1 | slots shown |
| `level` | `number` / `[l, r]` | | meter without an engine |
| `source` | AudioSource-like | engine tap | live meter |
| `master` | `boolean` | | master strip (wider, limiter) |
| `limiter` | `boolean` | | limiter on (master) |
| `studio`, `track` / `bus` / `master` | | | binding |
| `engine` | `AudioEngine` | | meter tap and live drag preview |
| `width` | `"narrow"` / `"wide"` | `"wide"` | strip width |
| `show` | `{ name, meter, fader, pan, mute, solo, arm, sends, inserts, readout }` | all `true` | parts on / off |
| `floor` / `ceiling` | dB | `-60` / `6` | fader range |
| `labels` | object | translated | every text |
| `motion` | `boolean` / `"none"` | on | all motion |
| `motions` | `{ press?, solo? }` | spring, pulse | replace (`{ frames, duration, easing }` / function) or `false` |
| `onVolumeChange` / `onVolumeCommit` | `(v) => void` | | fader moved / released |
| `onPanChange` / `onPanCommit` | `(v) => void` | | pan moved / released |
| `onMuteChange` / `onSoloChange` / `onArmChange` / `onLimiterChange` | `(on) => void` | | toggles |
| `onSendChange` / `onSendCommit` | `(bus, level) => void` | | send knobs |
| `onInsertClick` | `(index, ref \| null) => void` | | open an effect picker |
| `onInsertBypass` | `(index, bypass) => void` | | bypass toggled |
| `onPeakReset` | `() => void` | | readout reset |
| `class` | class value | | |

`toDb(x)`, `fromDb(db, floor)` and `formatDb(db)` ("−6.0 dB") are exported too.

## Accessibility

The strip is a `group` named after the channel. The fader is a slider spoken in dB ("−6.0 dB"); double click resets it
to 0 dB. Pan and sends are knobs (sliders) spoken as L / C / R and dB. Mute, solo, record-arm (and the master's
limiter) are toggle buttons with `aria-pressed`, one Tab stop with arrow keys between them (roving focus, mirrored in
right-to-left text). Insert slots are buttons; bypass is a toggle. The peak readout is a button named with its value
that resets it. The meter is a `meter` per channel. Reduced motion: no spring, no pulse, no dim transition.

## Composed of

LevelMeter, Slider, Knob, IconButton, Button.
