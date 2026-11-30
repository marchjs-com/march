`audioSource(input, options)` turns "something that makes sound" into numbers a UI can draw. You give it what to listen
to (the microphone, an `<audio>` element, a stream, a built-in demo, or even just a number), and it gives you signals:
how loud it is now, how much bass / mid / treble, the left and right levels, plus the raw waveform and spectrum on
demand. Every March meter and visualizer (`LevelMeter`, `Oscilloscope`, `Spectrum`, `Waveform` live mode, `Gauge`'s VU
needle, `AudioReactive`) reads from one of these, so one source can drive several views at once.

## When to use

- You want a custom view of live audio (a glowing logo that pulses with the music, a recording indicator): create a
  source, read its signals, or draw in `onUpdate`.
- You want to use a ready component: pass the same input to its `source` prop (`<LevelMeter source="mic" />`); it makes
  the source for you through `toAudioSource` and stops it when the component goes away. Make the source yourself when
  several components share it, or you need `start()` / `stop()` under your control.
- You need loudness in LUFS: wrap the source with `loudness(source)`.

## How it works

`audioSource` returns an object at once and loads no Web Audio until a source with a real input is started. What the
input does:

- `"demo"`: a short synthesized loop (chords, bass, hi-hat). No file, no permission. It is silent unless
  `audible: true`.
- `"mic"`: the microphone. `start()` asks the browser for permission, so call it from a click. Muted to the speakers by
  default (it would echo); `audible: true` plays it.
- an `<audio>` / `<video>` element: read through the element's `mediaChain` (after any effects); it keeps playing to the
  speakers as before.
- a `MediaStream` (a call, a screen capture), or an `AudioNode` of your own made on `audioContext()`.
- a number or a function returning a number 0–1 (`() => $cpu / 100`): a synthetic tone whose loudness is the number, so
  every meter works without any audio. It needs no permission and starts at once.

While started, the source measures on the motion engine's clock, but only when something is using it (`use(el)`, which
every audio component calls for its own element) **and** that element is on screen. Under reduced motion it measures
twice a second. Level, bands and channels are smoothed: they rise at once and fall gradually. Two analysers (left, right)
feed everything. `stop()` releases the microphone and zeroes the readings.

## Options

- `fftSize` — analysis window size, a power of two 32–32768 (rounded to one). Default 2048. Larger gives a finer
  spectrum but slower reaction. `bins` is half of it.
- `smoothing` — fall-off of level and bands, 0 (none) – 0.99. Default 0.8.
- `audible` — also play `"mic"` / `"demo"` through the speakers. Default false.
- `bandEdges` — upper edges of the bass and mid bands in Hz. Default `[250, 4000]`; treble runs to half the sample rate.

## Returns

An `AudioSource`:

- signals: `level()` 0–1 (RMS, scaled so a full-scale sine reads 1), `bands()` `{ bass, mid, treble }`, `channels()`
  `[left, right]`, `peak()` (the unsmoothed highest of the two channels, for clip lights), `active()`, `error()`
  (`null`, `"unsupported"`, `"denied"` or the error message);
- `sampleRate()` (0 before start; 48000 for number inputs) and `bins`;
- `waveform(out?, channel?)` (−1…1; left, or `1` for right) and `spectrum(out?)` (0–1 per bin; bin i is at
  `i × sampleRate() / fftSize` Hz); pass a typed array to reuse it, otherwise a new one is made;
- `start()`, `stop()`, `use(el)` (keep reading while `el` is visible; returns the release), `onUpdate(fn)` (after each
  reading; returns the unsubscribe).

## Example

```tsx
import { audioSource } from "march/audio";
import { LevelMeter } from "march/ui";

function Recorder() {
  const mic = audioSource("mic");
  let $on = false;

  const toggle = async () => {
    if ($on) { mic.stop(); $on = false; return; }
    await mic.start();                 // asks for permission; must come from a click
    $on = !mic.error();                // error() is "denied" or "unsupported" when it failed
  };

  return <div>
    <button on:click={toggle}>{$on ? "Stop" : "Record"}</button>
    {/* the meter reads the same source and calls use() for its own element */}
    <LevelMeter source={mic} channels={2} />
    <p>{mic.error() === "denied" ? "Microphone blocked" : `Bass ${Math.round(mic.bands().bass * 100)}%`}</p>
  </div>;
}
```

## Common mistakes

- Calling `start()` outside a user gesture: the microphone permission and a suspended audio context both need one.
- Reading signals and seeing zeros: nothing is measuring until a component calls `use(el)` (or a meter is on screen); a
  source only works while it is visible.
- Making a new source on every render of a component: make it once, or pass the input to the component's `source` prop.
- Forgetting `stop()` on a source you made yourself: the microphone stays on. Components stop only the sources they made.
- Expecting `"mic"` to be audible: set `audible: true` and use headphones.
