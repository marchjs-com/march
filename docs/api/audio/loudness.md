`loudness(source, options)` measures how loud an audio source sounds the way broadcast and streaming meters do, in
LUFS (loudness units relative to full scale). Level and RMS tell you how big the waveform is; loudness tells you how
loud it is perceived, which is what you need to keep a track at the same volume as the next one or to aim at a target
such as -14 LUFS for streaming or -23 LUFS for broadcast. It returns signals, so a meter or a warning can read them
directly. `LoudnessGraph` draws these readings as a history.

## When to use

- A loudness meter, a "too loud" warning, or normalising tracks to a target: **loudness**.
- Just a bouncing bar or glow: the source's own `level()` and `bands()` are cheaper and enough.
- Offline measuring of a decoded file or samples in a worker: use `kWeighting` and `lufs` yourself.

## How it works

`loudness` subscribes to the source with `onUpdate`, so it computes a new reading every time the source measures (which
happens only while something uses the source and its element is on screen; twice a second under reduced motion). For
each reading it takes the latest waveform window of both channels, K-weights it (`kWeighting` for the source's sample
rate), takes the mean square per channel and adds them. From these blocks it derives:

- `momentary()` — the average over the last 400 ms, in LUFS.
- `shortTerm()` — the average over the last 3 s, in LUFS.
- `integrated()` — the loudness of everything since the start or the last `reset()`: 400 ms blocks are collected every
  100 ms and gated as BS.1770 says (blocks below -70 LUFS are dropped, then blocks more than 10 LU below the average of
  the rest), so silence between songs does not drag it down.
- `correlation()` — how related left and right are, -1 (opposite phase, will cancel in mono) through 0 (unrelated, wide)
  to +1 (identical, mono), averaged over `correlationWindow` ms (default 300).

Silence reads -70 (`LUFS_FLOOR`) and correlation 0. The windows are what the source reads per frame (`fftSize` samples),
so this is an approximation of a sample-exact meter: within a few tenths of a dB on steady material. It is good for
aiming at a target, not for certified compliance reports. It stops with the current owner (`onCleanup`), or call
`stop()`; `reset()` clears the history for a new track.

## Parameters

- `source` — an `AudioSource` (from `audioSource`).
- `options.correlationWindow` — the correlation averaging time in ms, default 300 (at least 100).

## Returns

`{ momentary, shortTerm, integrated, correlation, reset, stop }`: four accessors and two functions.

## Example

```tsx
import { audioSource, loudness } from "march/audio";

function StreamingCheck(props: { audio: HTMLAudioElement }) {
  const song = audioSource(props.audio);
  const lu = loudness(song);
  const meter = <p>Measuring…</p> as HTMLElement;
  song.use(meter);                       // readings only run while this element is on screen

  props.audio.addEventListener("ended", () => console.log("Integrated:", lu.integrated().toFixed(1), "LUFS"));
  props.audio.addEventListener("loadstart", () => lu.reset());   // a new track: start the integrated reading again

  return <div>
    {meter}
    <p>Short-term {lu.shortTerm().toFixed(1)} LUFS</p>
    {lu.shortTerm() > -13 ? <strong>Too loud for streaming (target -14)</strong> : null}
    <p>Stereo correlation {lu.correlation().toFixed(2)}</p>
  </div>;
}
```

## Common mistakes

- Reading the values and getting -70: the source is not started, or nothing called `use(el)`, or it is off screen.
- Comparing with a hardware meter on a short or changing signal: use `integrated()` over a whole track; momentary values
  move quickly.
- Forgetting `reset()` when a new track starts: the integrated value keeps averaging the old one in.
- Calling it outside a component and expecting an automatic stop: it only stops with an owner or `stop()`.
