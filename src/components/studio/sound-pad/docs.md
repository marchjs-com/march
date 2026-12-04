# SoundPad

A small sound-design board for the procedural one-shots of march/studio/sounds: whoosh, swipe, pop, click, tick,
toggle, success, notify and error. Press a pad to hear it, shape it with knobs (length, pitch, brightness, volume,
direction), see its waveform, download it as a WAV file, and switch March's UI sound kit on or off for the whole app.
Every sound is synthesized: nothing is downloaded, nothing is licensed.

```tsx
<SoundPad bind:value={$sound} bind:params={$params} />
<SoundPad sounds={["success", "error", "notify"]} uiToggle={false} onExport={(wav, name) => upload(wav, name)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `OneShotName` | `"whoosh"` | the chosen pad (`bind:value`) |
| `params` | `{ [sound]: OneShotOptions }` | `{}` | options per sound (`bind:params`) |
| `onChange` | `(sound) => void` | | |
| `sounds` | `OneShotName[]` | all nine | the pads and their order |
| `preview` | `boolean` | `true` | waveform preview |
| `download` | `boolean` | `true` | the WAV download button |
| `uiToggle` | `boolean` | `true` | the "UI sounds" switch (march/studio/ui-sounds) |
| `sampleRate` | `number` | `44100` | of the WAV file |
| `motion` | `boolean` / `"none"` | on | pads pulse, knobs glide; reduced motion: still |
| `context` | `() => BaseAudioContext` | march/audio's shared context | |
| `labels` | `{ title, pads, params, play, download, uiSounds, direction, up, down, on, off, preview, knobs, sounds, saved(file) }` | translated | every text |
| `onPlay` | `(sound, options) => void` | | a sound played |
| `onExport` | `(wav: Blob, name) => void` | a download | replaces the download |
| `class` | class value | | |

## Accessibility

The pads are a named `group` of buttons; the chosen one is `aria-pressed`. Each knob is a `slider` with its unit in
the spoken value; direction and on / off are radio groups; the UI sounds switch is a `switch`. A polite live region
announces a finished export. Pads pulse only when motion is allowed.

## Composed of

Button (pads, play, download), Knob (parameters), ChoicePicker (direction, on / off), Toggle (UI sounds switch),
Waveform (preview); march/studio/sounds (`renderSound`, `oneShot`), march/media-out/wav (`encodeWav`) and march/studio/ui-sounds.
