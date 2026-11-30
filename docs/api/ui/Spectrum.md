`Spectrum` shows which frequencies are in a sound right now: the low notes (bass, a kick drum, a male voice's body) on
one side and the high ones (cymbals, the "s" in speech) on the other, each bar as tall as that part of the sound is
loud. It is the "music visualizer" of a player, the analyser of an audio tool, or a playful sign that a microphone
hears something. Bars are spread on a logarithmic frequency scale, the way the ear hears pitch, so the bass gets as
much room as the treble. Small peak caps sit on top of the bars and fall slowly, and four layouts are built in:
`bars`, `mirror`, `circle` and `line`. Colour it with one theme colour, the four HADİ brand colours or your own list.

## When to use

- The frequency content of live sound: **Spectrum**.
- The waveform itself (the trace over time): **Oscilloscope**.
- A recording's loudness over its whole length, with seeking: **Waveform**.
- A single level, needles or LUFS targets: **LevelMeter**, **StereoVu**, **LoudnessGraph**.
- Something on the page that should only *move* with the sound: **AudioReactive** (no canvas).

## How it works

`Spectrum` runs once and returns a `<div class="m-spec" role="img">` with one `<canvas>` and an idle text.

- **Source.** `source` goes through march/audio: an `AudioSource` is used as it is; a number, `"mic"`, `"demo"`, an
  element or a stream becomes a source owned by the view, and a different source later replaces it. A source made
  here starts on the page's first gesture (at once when the page already had one; a number starts straight away). An
  `AudioSource` you pass is yours to start with `await src.start()` (the microphone from a click).
- **Readings.** The source analyses the sound with an FFT only while the view is on screen and calls back after each
  reading. The view then groups the FFT bins into `bars` bands between `minHz` and `maxHz` (log or linear), applies
  `gain`, moves the peak caps down by `peakFall` heights per second (or up to a louder bar at once), and draws.
- **Layouts.** `bars`: from the bottom; `mirror`: up and down from the middle line; `circle`: spokes around a ring
  (default height 240 px); `line`: a smooth curve with a soft fill. In `bars` and `mirror` a quiet bar is also drawn
  dimmer, so the shape does not rely on colour alone.
- **Colours.** `color` sets one token; `colors` sets several from low to high, as a gradient or hard `segments`
  (around the ring for `circle`). Colours are read from the theme and re-read when the theme or the props change.
- **Idle.** With no active source the bars sit flat and dim and the idle text shows.
- Off screen nothing is computed or drawn; under reduced motion the source reads twice a second and the caps are off.

## Props

- `source` — an `AudioSource`, `"mic"`, `"demo"`, an `<audio>` / `<video>`, a `MediaStream`, or a number 0–1.
- `variant` — `"bars"` (default), `"mirror"`, `"circle"` or `"line"`.
- `bars` — number of bars. Default `48`.
- `scale` — `"log"` (default) or `"linear"`. `minHz` / `maxHz` — the range shown. Default `30` and `16000`.
- `peaks` — the falling caps. Default `true`. `peakFall` — their speed in full heights per second. Default `0.5`.
- `gap` / `radius` — space between bars and their corner radius, px. Default `2` and `2`.
- `gain` — amplification. Default `1`.
- `color` — one theme colour token. Default the accent.
- `colors` — `"brand"` (orange, blue, green, purple), a list of tokens, or `"single"` (use `color`).
- `paint` — how several colours are laid out: `"gradient"` (default) or `"segments"`.
- `height` — px number or CSS length. Default 160 px (240 px for `circle`).
- `label` — accessible name. Default "Spectrum" (translated).
- `idleText` — text when there is no signal. Default "No signal"; `false` for none.
- `draw` — `(ctx, { width, height, values, peaks, edges, color, active }) => void`, your layer after each frame;
  `edges` are the bar boundaries in Hz, useful for labels.
- `motion` — `false` or `"none"`: no falling caps. `class` — extra classes on the root.

## Example

```tsx
import { Spectrum, Button } from "march/ui";
import { audioSource } from "march/audio";

function Visualizer(props: { player: HTMLAudioElement }) {
  // the <audio> keeps playing to the speakers; the analyser only listens
  const song = audioSource(props.player);
  let $look: "bars" | "mirror" | "circle" | "line" = "mirror";
  return <div>
    <Button on:click={async () => { await song.start(); void props.player.play(); }}>Play</Button>
    <Button variant="ghost" on:click={() => { $look = $look === "mirror" ? "circle" : "mirror"; }}>Change look</Button>
    <Spectrum source={song} variant={$look} colors="brand" bars={64} gap={1} label="Now playing" />
  </div>;
}

// speech only: a narrower range, one colour, no caps
const Voice = (props: { mic: ReturnType<typeof audioSource> }) =>
  <Spectrum source={props.mic} variant="line" color="success" minHz={80} maxHz={8000} peaks={false} height={96} />;
```

## Accessibility and keyboard

The view is an image (`role="img"`) named "<label>: <level in words>, loudest near <frequency>", for example
"Spectrum: loud, loudest near 220 Hz", or "<label>: No signal". The name changes at most once a second, so screen
readers are not flooded. It is not focusable and has no keyboard actions. Under reduced motion the caps are off and the
bars update twice a second.

## Common mistakes

- Passing `source="mic"` and expecting the microphone prompt on page load: the source starts on the page's first
  gesture. To choose the moment, create it with `audioSource("mic")` and call `start()` from a click.
- Showing up to 16 kHz for speech: most of the view stays empty. Narrow `minHz` / `maxHz` to the material.
- Giving `colors` and expecting `color` to apply: a list wins; set `colors="single"` (or leave it out) to use `color`.
- Expensive work in `draw`: it runs on every frame.
