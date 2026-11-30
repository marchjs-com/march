`LoudnessGraph` is the loudness meter of a broadcast or streaming tool: it shows how loud a sound is *as people
perceive it*, measured in LUFS (loudness units relative to full scale), and how that loudness moved over the last
seconds. Streaming services and broadcasters ask for a target (around −14 LUFS for most streaming platforms, −23 LUFS
for EBU R128 broadcast), and this view lets someone mixing a podcast or running a live stream see whether they hit
it. It has three parts: numeric readouts at the top, a history graph with target lines, and a second graph of the
stereo correlation (whether the left and right channels are in phase).

## When to use

- A producer, streamer or editor needs to aim at a loudness target: **LoudnessGraph**.
- "Is there sound, and how strong?" with a simple bar: **LevelMeter**; classic needles per channel: **StereoVu**.
- The frequencies or the wave shape of the sound: **Spectrum** / **Oscilloscope**.
- Only the numbers, without a view: march/audio's `loudness(source)` gives `momentary()`, `shortTerm()`,
  `integrated()` and `correlation()` accessors.

## How it works

`LoudnessGraph` runs once and returns a `group` element (`.m-lg`) with the readouts and two LineCharts.

- **Input.** With `source`, it loads march/audio lazily (only then), makes the loudness meter of the source and reads
  it while the graph is on screen. The meter applies K-weighting (ITU-R BS.1770) and gives momentary (400 ms) and
  short-term (3 s) loudness, the gated integrated loudness since the start, and the correlation. With `value` instead,
  it reads your `{ momentary, shortTerm, integrated, correlation }` object (a signal is fine), for a meter that runs
  elsewhere, for example on a server. A missing value is drawn as a gap.
- **Recording.** On the motion engine's clock it records `rate` readings per second into a history `span` seconds
  long; older rows drop off. The time axis always covers the whole span (empty rows pad it at first). Recording
  stops off screen, while `paused`, and when there is no input.
- **Readouts.** Each number tweens to the newest reading over `duration` ms (a new reading mid-way continues from
  where it is). With `motion={false}` or reduced motion they jump. While `paused` the readouts keep following the
  input; only the graph stands still.
- **Graphs.** The loudness chart draws the chosen lines plus a flat line per target on the `range` axis; the
  correlation chart is fixed at −1 … +1 and 80 px high. Both are full LineCharts (tooltips, keyboard, data table).

## Props

- `source` — a live sound: an `AudioSource` or what makes one. A source made here starts on the page's first gesture; an `AudioSource` you pass (microphone or file) has to be started by you.
- `value` — readings instead of a source: `{ momentary, shortTerm, integrated, correlation }`, numbers or `null`.
- `span` — seconds of history, 2–3600. Default `30`. `rate` — readings recorded per second, 0.5–60. Default `10`.
- `show` — loudness lines: any of `"momentary"`, `"shortTerm"`, `"integrated"`. Default the first two.
- `targets` — target lines `[{ value, label?, color? }]` in LUFS; `false` for none. Default −14 and −23; a target without
  `label` is named "Target" plus its value ("Target -14.0").
- `range` — the LUFS axis `[low, high]`. Default `[-40, 0]`.
- `height` — height of the loudness chart in px. Default `200`.
- `colors` — theme tokens per line: `{ momentary, shortTerm, integrated, correlation }`. Defaults `info`,
  `brand-purple`, `success`, `brand-gold`.
- `labels` — texts of the readings; `label` — name of the whole meter. Defaults "Momentary", "Short-term",
  "Integrated", "Correlation" and "Loudness" (translated).
- `format` — `(lufs) => string` for every LUFS number. Default one decimal in the page's language; −70 or less
  (silence) is "–∞".
- `paused` — stop recording. Default `false`.
- `parts` — `{ readouts, loudness, correlation, targets, legend }`; set one to `false` to remove it.
- `duration` — readout tween length in ms. Default `180`. `motion` — `false` or `"none"`: readouts jump.
- `class` — extra classes on the root.

## Events

- `onSample(reading)` — called with each recorded row `{ momentary, shortTerm, integrated, correlation }` (numbers
  or `null`), for logging or your own alerts.

## Example

```tsx
import { LoudnessGraph, Button } from "march/ui";
import { audioSource } from "march/audio";

function MixCheck(props: { player: HTMLAudioElement }) {
  // the element keeps playing to the speakers; the meter only listens
  const song = audioSource(props.player);
  let $paused = false;
  return <section>
    <Button on:click={() => song.start()}>Measure</Button>
    <Button variant="ghost" pressed={$paused} on:click={() => { $paused = !$paused; }}>Freeze graph</Button>
    <LoudnessGraph source={song} paused={$paused} span={60} show={["shortTerm", "integrated"]}
      targets={[{ value: -16, label: "Podcast" }, { value: -14, label: "Streaming" }]} />
  </section>;
}

// readings from a server meter, without the correlation part
const Remote = (props: { meter: () => { shortTerm: number; integrated: number } }) =>
  <LoudnessGraph value={props.meter} rate={4} parts={{ correlation: false }} />;
```

## Accessibility and keyboard

The meter is a `group` named by `label`. Each readout is a `role="meter"` with its name, `aria-valuenow` and a text
value such as "-14.2 LUFS" ("no reading" without one); the spoken value changes at most four times a second. The
graphs are LineCharts: titled images with arrow-key navigation over points and a hidden data table. The correlation
bar runs from −1 on the left to +1 on the right in every language, as phase meters do.

## Common mistakes

- Passing a source and never calling `start()`: no readings arrive and the graph stays empty.
- Expecting `value` and `source` together: when `source` is set, `value` is ignored.
- Treating it as a delivery certificate: it works on the analyser's sample windows and is within a few tenths of a dB
  on steady material, good for aiming at a target, not for compliance reports.
- Mutating the object returned by `value` in place: give a new object (or a new signal value) for each reading.
