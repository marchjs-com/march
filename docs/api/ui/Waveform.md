`Waveform` draws a sound as a row of vertical bars, the way a voice message in a chat or an episode in a podcast
player shows it: tall bars where it is loud, short ones where it is quiet. The bars can come from numbers you already
have (`peaks`), from an audio file it downloads and analyses itself (`src`), or live from a microphone or stream
(`source`), rolling in from the end as the sound arrives. On top of the bars it shows how much has been played (a
playhead and coloured bars), optional chapters (`regions`) and, with `seekable`, it becomes a slider you press, drag
or move with the keyboard to jump in the recording. `live` without a source is a purely decorative "recording…"
animation that needs no audio at all.

## When to use

- A recording people listen to and scrub through (voice notes, podcasts, interviews): **Waveform** with `peaks` or
  `src`, plus `currentTime` / `duration` and `seekable`.
- Showing that the microphone is picking something up while recording: **Waveform** with `source` or `live`.
- The live *shape* of the signal (oscillating trace) or its *frequencies*: **Oscilloscope** or **Spectrum**.
- A plain progress bar for any media without the sound's shape: **Slider** or **Progress**.

## How it works

`Waveform` runs once. The root is a `<div class="m-wave">` holding a track with the region bands, one `<canvas>` for
the bars and a playhead line, then a row of region labels. Only the canvas is redrawn; nothing re-renders.

- **Bars.** With `peaks`, the numbers are resampled to the bar count (`resamplePeaks`: the highest value per bucket).
  With `src`, the file is fetched and decoded only when the waveform first comes on screen (`decodePeaks`, cached per
  URL); its duration is used when `duration` is not given, and `onLoad` fires. A later `src` loads the new file.
  With `source`, every 70 ms the loudest level since the last bar is pushed in at the inline end (up to 1024 bars of
  history); a new source starts a fresh history. With `live` and no `source`, a row of DOM bars is animated on the
  compositor (`play()`): no canvas, no audio code, no per-frame script.
- **Position.** `progress` (0–1) wins; otherwise `currentTime / duration`. While dragging, the drag position is shown;
  when nothing gives a position, a seekable waveform remembers the last seek. Bars before the position use the
  progress colour; hovering a seekable waveform previews the stretch up to the pointer.
- **Seeking.** `seekable` makes the root a slider: a press jumps, a drag scrubs (Escape cancels), arrows move ±5 %,
  Page Up / Page Down ±10 %, Home / End to the ends. Each commit calls `onSeek(progress, seconds)`. A waveform with a
  live `source` is never seekable.
- **Motion.** Bars grow in over 600 ms when they arrive and the decorative bars move; `motion={false}` or reduced
  motion makes them still and lets a live source read twice a second.
- The canvas is sized in device pixels and re-reads the theme colours when the theme or `color` changes.
- `data-state` on the root is `idle`, `loading`, `ready`, `error` (the file failed) or `live`.

## Props

- `peaks` — bar heights 0–1, any length (`number[]` or `Float32Array`); accepts a signal.
- `src` — audio file URL (same-origin or CORS); accepts a signal.
- `source` — live audio: an `AudioSource` from march/audio or something it can be made from. Start it yourself.
- `live` — `true` with no `source`: the decorative recording animation. Default `false`.
- `progress` — playhead 0–1. `currentTime` / `duration` — playhead and length in seconds.
- `regions` — `[{ start, end, label?, color? }]`, in seconds when a duration is known, else 0–1. Bands lie under the
  bars, labels below; colours default to the category colours in turn.
- `bars` — fixed bar count (their width then fills the box). Default: as many as fit (24 for decorative bars).
- `barWidth` / `gap` — px, default 3 and 2. `rounded` — round bar ends, default `true`.
- `align` — `"mirror"` (centred, default) or `"bottom"` (standing on a baseline).
- `height` — bar area height in px, default 48 (`--m-wave-h`).
- `color` / `progressColor` — theme colour tokens of the bars (default a quiet grey; live bars the accent) and of the
  played bars and playhead (default the accent).
- `playhead` / `regionLabels` — `false` hides the line / the label row. Default `true`.
- `seekable` — make it a slider. Default `false`; accepts a signal.
- `label` — accessible name. Default "Waveform" ("Live waveform" with a source).
- `valueText` — `(seconds, duration) => string`, the spoken position. Default "1:05 of 4:00" plus the region's label.
- `motion` — `false`: no grow-in, decorative bars still. `class` — extra classes on the root.

## Events

- `onSeek(progress, seconds)` — after a press, a drag or a key; `seconds` is 0 without a duration.
- `onRegionClick(region, index)` — a press without dragging landed inside a region (it also seeks there).
- `onLoad({ peaks, duration })` — the `src` file was decoded.

## Example

```tsx
import { Waveform, Button } from "march/ui";

function VoiceNote(props: { url: string; peaks: number[]; seconds: number }) {
  const audio = new Audio(props.url);
  let $t = 0;
  let $playing = false;
  audio.ontimeupdate = () => { $t = audio.currentTime; };
  audio.onended = () => { $playing = false; };
  const toggle = () => { $playing ? audio.pause() : void audio.play(); $playing = !$playing; };
  return <div class="voice-note">
    <Button variant="ghost" on:click={toggle}>{$playing ? "Pause" : "Play"}</Button>
    {/* stored peaks: no download needed to draw the bars */}
    <Waveform peaks={props.peaks} currentTime={$t} duration={props.seconds} height={32} seekable
      onSeek={(_p, s) => { audio.currentTime = s; }} label="Voice message" />
  </div>;
}

const Episode = (props: { chapters: { start: number; end: number; label: string }[] }) =>
  <Waveform src="/episodes/42.mp3" regions={props.chapters} seekable align="bottom" />;
```

## Accessibility and keyboard

Seekable: `role="slider"`, focusable, with `aria-valuenow` in whole seconds (percent without a duration) and
`aria-valuetext` such as "1:05 of 4:00, Chapter 2", so a playing recording is announced at most once a second. Arrow
keys follow the reading direction on right-to-left pages. Not seekable: `role="img"` named "<label>, <duration>".
Decorative bars are `aria-hidden`.

## Common mistakes

- Passing `source={audioSource("mic")}` and seeing nothing: a microphone source has to be started with
  `await source.start()` from a click.
- Giving both `progress` and `currentTime`: `progress` wins.
- Updating `peaks` with a mutated array: replace it (`$peaks = [...next]`) so the signal changes.
- Using `src` for very long files: everything is decoded in the browser; store peaks from the server instead.
