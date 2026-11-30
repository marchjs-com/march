`StereoVu` is the pair of needle meters you know from a tape deck or a mixing desk: two VU meters side by side on one
panel, the left channel and the right, each with a small peak light underneath that flashes red when its channel gets
too loud. It shows the level of a stereo sound the way engineers have read it for decades: a needle that swings with
a deliberate 300 ms "VU" response, a dB scale that crowds towards the top, and a red zone from 0 VU up. Use it in
audio and streaming tools, in a retro-styled player, or anywhere two levels should be compared at a glance. The
dials are two `Gauge`s with `variant="vu"`; StereoVu feeds them, adds the lights and draws the panel.

## When to use

- Left and right levels with the classic needle look: **StereoVu**.
- One level as a bar (a microphone check, an upload meter): **LevelMeter**; one needle dial of any kind: **Gauge**.
- Loudness in LUFS against a delivery target: **LoudnessGraph**.
- The waveform or the frequencies: **Oscilloscope**, **Spectrum**.

## How it works

`StereoVu` runs once and returns a `group` element (`.m-svu`) with two channels; each channel is a Gauge and a foot
row with the channel letter and a peak light.

- **Levels.** With `source`, it loads march/audio lazily and reads the source's left / right levels while the panel
  is on screen. With `value`, it reads your `[left, right]` (or one number for both), which may be a signal. Levels
  are 0–1 amplitudes.
- **dB.** Each level is converted with `vuDb(level, reference)`: `20·log10(level / reference)`, so the `reference`
  level reads 0 VU. The default 0.5 is −6 dBFS; studios often line up at 0.126 (−18 dBFS).
- **Needles.** The Gauge moves each needle on the motion engine: `"vu"` ballistics (default), a `"spring"`, or
  `"none"` (jump). `motion={false}` and reduced motion make them jump too.
- **Peak lights.** When a channel reaches `peak` VU dB, its light turns on (`onPeak(channel)` fires once per lighting)
  and stays for `peakHold` ms after the last loud reading; `peakHold={0}` keeps it lit until pressed. Pressing a light
  turns it off and calls `onPeakReset(channel)`. The timers are cleared when the panel is removed.
- The pair always reads left then right, also on right-to-left pages: the channels are physical sides.

## Props

- `source` — a live sound: an `AudioSource` or what makes one. A source made here (`"mic"`, `"demo"`, an element, a stream) starts on the page's first gesture; an `AudioSource` you pass is yours to start (`await src.start()`).
- `value` — levels 0–1 instead: `[left, right]` or one number; accepts a signal. Ignored when `source` is set.
- `reference` — the level 0–1 that reads 0 VU. Default `0.5`; values ≤ 0 fall back to it.
- `peak` — VU dB where a light comes on; `false` removes the lights. Default `1`.
- `peakHold` — ms a light stays lit; `0` latches it until pressed. Default `1200`.
- `redline` — where the red zone starts, VU dB; `false` for none. Default `0`.
- `needle` — `"vu"` (default), `"spring"` or `"none"`.
- `caption` — text on each dial. Default "VU"; `false` for none.
- `labels` — the letters on the panel. Default `["L", "R"]`. `channelNames` — spoken names. Default
  `["left", "right"]` (translated).
- `label` — accessible name of the panel. Default "Stereo VU". `peakLabel` — name of a light's button, followed by
  the channel name. Default "Reset peak".
- `panel` — `"metal"` (brushed, default), `"dark"` (black console) or `"wood"` (vintage cabinet).
- `size` — width of each meter in px. Default `220`.
- `color` — theme colour token of the needles. Default the dial's dark ink.
- `parts` — `{ panel, labels, lights, caption, ticks, glass }`; set one to `false` to remove it.
- `motion` — `false` or `"none"`: needles stand on the value at once. `class` — extra classes on the root.

## Events

- `onPeak(channel)` — a light came on (`0` left, `1` right).
- `onPeakReset(channel)` — a light was pressed and went off. Not called when a light times out by itself.

## Example

```tsx
import { StereoVu, Button } from "march/ui";
import { audioSource } from "march/audio";

function Deck(props: { player: HTMLAudioElement }) {
  const song = audioSource(props.player);
  let $clips = 0;
  return <div>
    <Button on:click={async () => { await song.start(); void props.player.play(); }}>Play</Button>
    {/* studio line-up: 0 VU = -18 dBFS; lights latch until pressed */}
    <StereoVu source={song} reference={0.126} peak={2} peakHold={0} panel="dark"
      onPeak={() => { $clips = $clips + 1; }} />
    <p>Overloads: {$clips}</p>
  </div>;
}

// any two numbers, for example levels from a server
const Remote = (props: { left: () => number; right: () => number }) =>
  <StereoVu value={() => [props.left(), props.right()]} panel="wood" size={180} needle="spring" />;
```

## Accessibility and keyboard

The panel is a `group` named by `label`. Each dial is a `meter` named "Stereo VU, left" / "Stereo VU, right" with its
value in dB, spoken at most four times a second. Each peak light is a real button with `aria-pressed="true"` while
lit, named "Reset peak, left"; Tab reaches it and Enter or Space turns it off. Under reduced motion the needles jump
and a live source reads twice a second.

## Common mistakes

- Giving an `AudioSource` and never starting it: the needles rest at the bottom.
- Passing dB values in `value`: it takes linear levels 0–1. Convert with `10 ** (db / 20)` if you have dBFS.
- Expecting `value` to work together with `source`: when `source` is set, `value` is ignored.
- Leaving `reference` at 0.5 for studio material that sits around −18 dBFS: the needles barely move. Use `0.126`.
