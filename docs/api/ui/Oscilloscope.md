`Oscilloscope` draws the shape of a sound as it happens: the line that rises and falls with the air pressure, like
the screen of a lab oscilloscope. A clean tone draws a smooth wave, a voice draws jagged peaks, silence draws a flat
line. It holds the picture still by "triggering" each sweep at the same point of the wave, leaves a short phosphor
afterglow so movement reads smoothly, and can switch to `mode="xy"` to plot the left channel against the right (a
Lissajous figure, the classic stereo image). Two looks are built in: `modern` (a clean panel in the theme's colours)
and `crt` (a dark green tube with scanlines). Use it in audio tools, music apps, voice features and as a lively
decoration that proves a microphone is working.

## When to use

- Show the waveform itself, live: **Oscilloscope**.
- Show which frequencies are present (bass vs. treble): **Spectrum**.
- Show a recording's bars, with a playhead and seeking: **Waveform**.
- Show loudness against a target, or VU needles: **LoudnessGraph**, **StereoVu**, **LevelMeter**.

## How it works

`Oscilloscope` runs once and returns a `<div class="m-osc" role="img">` holding an optional grid, one `<canvas>` and an
idle text. Drawing happens on the canvas only.

- **Source.** `source` goes through march/audio: an `AudioSource` is used as it is; a number, `"mic"`, `"demo"`, an
  element or a stream becomes a source owned by the scope. A different source later replaces it. A source made here
  starts on the page's first gesture (at once when the page already had one; a number starts straight away). An
  `AudioSource` you pass is yours to start (`await src.start()`, from a click for the microphone).
- **Frames.** The source reads only while the scope is on screen and calls back after each reading; the scope then
  draws one frame. Off screen it draws nothing; under reduced motion it gets two readings a second.
- **Wave mode.** `timebase` ms of samples fill the width. With `trigger` on, each sweep starts where the signal rises
  through 0 (or through the given level), so a periodic sound stands still instead of sliding.
- **XY mode.** Left goes across, right goes up. A mono input would draw a diagonal line, so it is paired with itself a
  quarter period later, which draws an ellipse instead.
- **Afterglow.** Each frame fades the previous one by `1 − persistence` instead of clearing it. Off when idle, with
  `motion={false}` and under reduced motion.
- **Idle.** With no source, or a source that is not active, a dim flat line (a dot in XY mode) and the idle text show.
- Colours are read from the theme (`--m-osc-line` follows `color`) and re-read when the theme, `color` or `look`
  change; any drawn prop change redraws the current frame.

## Props

- `source` — an `AudioSource`, `"mic"`, `"demo"`, an `<audio>` / `<video>`, a `MediaStream`, or a number 0–1.
- `mode` — `"wave"` (default) or `"xy"`.
- `trigger` — `true` (default: rising through 0), a level −1…1, or `false` (free running).
- `timebase` — milliseconds across the screen. Default `20` (one cycle of a 50 Hz hum).
- `persistence` — afterglow from `0` (none) to `0.95` (long trails). Default `0.55`.
- `grid` — `true` (10 × 8 divisions, default), `false`, or `{ x, y }` divisions.
- `look` — `"modern"` (default) or `"crt"`.
- `color` — theme colour token of the trace (`"brand-green"`, `"success"`). Default the accent; phosphor green on CRT.
- `lineWidth` — px. Default `2`. `glow` — px of blur around the trace; `0` / `false` for none. Default 8 (14 on CRT).
- `gain` — vertical amplification; values beyond the screen are clipped. Default `1`.
- `height` — px number or CSS length. Default 180 px.
- `label` — accessible name. Default "Oscilloscope" (translated).
- `idleText` — text when there is no signal. Default "No signal"; `false` for none.
- `draw` — `(ctx, { width, height, samples, color, active }) => void`, your layer after each trace (markers, a cursor).
- `motion` — `false` or `"none"`: no afterglow. `class` — extra classes on the root.

## Example

```tsx
import { Oscilloscope, Button } from "march/ui";
import { audioSource } from "march/audio";

function Scope() {
  // a synthesized loop: no file, no permission, silent unless audible is set
  const demo = audioSource("demo");
  let $xy = false;
  return <div>
    <Button on:click={() => demo.start()}>Start</Button>
    <Button variant="ghost" pressed={$xy} on:click={() => { $xy = !$xy; }}>XY</Button>
    <Oscilloscope source={demo} look="crt" mode={$xy ? "xy" : "wave"} persistence={0.8} height={220}
      draw={(ctx, f) => {
        // a centre marker drawn on top of every frame
        ctx.fillStyle = f.color; ctx.fillRect(f.width / 2 - 1, 0, 2, 6);
      }} />
  </div>;
}

// no audio at all: a number 0–1 drives a synthetic tone
const CpuScope = (props: { load: () => number }) =>
  <Oscilloscope source={() => props.load()} timebase={10} grid={false} idleText="Waiting…" />;
```

## Accessibility and keyboard

The scope is an image (`role="img"`) named "<label>: <level in words>": silent, quiet, moderate, loud or very loud
(translated), or "<label>: No signal". The words change at most once a second, so screen readers are not flooded. It
is not focusable and has no keyboard actions; put controls next to it. Under reduced motion there is no afterglow.

## Common mistakes

- Passing `source="mic"` and expecting the microphone prompt on page load: the source starts on the page's first
  gesture. To choose the moment, create it with `audioSource("mic")` and call `start()` from a click.
- A wave that slides: set `trigger` (default on) and a `timebase` that shows a few cycles.
- Turning up `gain` to see a quiet signal and getting flat tops: anything past full scale is clipped; raise the
  input level instead where you can.
- Heavy work in `draw`: it runs on every frame.
