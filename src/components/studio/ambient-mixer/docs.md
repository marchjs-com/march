# AmbientMixer

A calm soundscape mixer: rain, forest, café, waves, fire, night, white / pink / brown noise and binaural focus beats,
each on a tile with its own animated drawing, an on / off switch and a volume slider. Presets ("Focus", "Sleep",
"Rainy café", "Nature"), a master volume and a sleep timer that fades everything out. Every sound is synthesized in
the browser (march/studio/sounds): no files, no recordings. Nothing sounds before the first click.

```tsx
<AmbientMixer bind:mix={$mix} onTimerEnd={() => toast(t`Good night`)} />
<AmbientMixer kinds={["rain", "cafe", "brown"]} presets={false} timer={[20, 45]} fade={120} motion={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `mix` | `{ master, layers: { [kind]: { on, volume } } }` (JSON) | all off, master 0.8 | `bind:mix` keeps it in a signal |
| `onChange` | `(mix) => void` | | every change |
| `kinds` | `MixerKind[]` | all ten | the tiles and their order |
| `presets` | `{ [id]: { label?, mix } }` / `false` | Focus, Sleep, Rainy café, Nature | `false`: no presets row |
| `master` | `boolean` | `true` | master volume slider |
| `timer` | `number[]` (minutes) / `false` | `[15, 30, 60, 90]` | sleep timer choices |
| `fade` | `number` (s) | `60` | fade at the end of the sleep timer |
| `binaural` | `{ base?, preset? }` | 200 Hz, `"alpha"` | the focus beats tile |
| `icons` | `{ [kind]: node / false }` / `false` | built-in drawings | own drawings, or none |
| `animations` | `{ [kind]: (icon) => stop / false }` | built-in loops | own motions of the drawings |
| `motion` | `boolean` / `"none"` | on | drawings move while their tile sounds; reduced motion: still |
| `manager` | `boolean` | `true` | follow the AudioManager's volume and mute |
| `context` | `() => BaseAudioContext` | march/audio's shared context | |
| `labels` | `{ title, master, presets, timer, off, minutes(m), play, pause, volumeOf(name), remaining(time), ended, on(name), offOf(name), kinds, presetNames }` | translated | every text |
| `onTimerStart` / `onTimerEnd` / `onTimerCancel` | callbacks | | sleep timer events |
| `onPlay` / `onStop` | callbacks | | playback |
| `class` | class value | | |

`MIXER_KINDS`, `MIX_PRESETS` and `ambientAnimation(kind)` (the built-in motion, to wrap or reuse) are exported.
The binaural tile plays a different tone in each ear: it needs headphones, and it is for relaxation and focus only,
not a medical treatment.

## Accessibility

Each tile is a `group` named after its sound; its switch is a button with `aria-pressed`, its slider is named
"Volume of Rain" and speaks a percentage. Presets and the timer are ChoicePickers (radio semantics). A polite live
region announces "Rain on", "Rain off" and "Sleep timer ended"; the remaining time is read next to the countdown ring.
Drawings are decorative (`aria-hidden`) and stay still under reduced motion or `motion={false}`.

## Composed of

Button (tile switches), IconButton (play / pause), Slider (tile and master volume), ChoicePicker (presets, timer),
ProgressRing (timer countdown); sounds from march/studio/sounds (`ambient`, `noise`, `binaural`, `sleepTimer`).
