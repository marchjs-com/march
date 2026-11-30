`LevelMeter` is the column of LED lights from a studio mixing desk: segments that light up green, then amber, then red
as a level rises. A peak light stays on the highest recent segment for a moment and then falls; a clip light latches
on when the signal hits the top and stays on until someone presses it. You feed it either a number you already have
(`value`: CPU load, a download rate, a score, one or two channels) or a live sound (`source`: the microphone, an
`<audio>` element, a call's `MediaStream`), and it handles the scaling, the zones, the decibel maths and the screen
reader text.

## When to use

- A level that moves fast and is read at a glance (audio input, a VU meter, a live load reading): **LevelMeter**.
- A task that goes from 0 to done: **Progress**.
- A value on a dial with a needle (speed, revs): **Gauge**.
- A single slow value with a label and a percentage: **Progress** or a **StatTile**.
- A temperature in a tube with a scale: **Thermometer**.

## How it works

The segments are built once (again only when `segments`, `zones` or the channel count changes). A new reading never
creates nodes: it writes one CSS variable (`--m-lm-lit`, the number of lit segments) and moves the `is-peak` class to
another segment, so a meter that updates 60 times a second stays cheap.

- **From `value`:** an effect reads `value`, maps it from `min`…`max` to 0–1 and draws. The frame clock only runs
  while a peak light is still falling, then stops.
- **From `source`:** `march/audio` is loaded lazily (a meter of a plain number never downloads it). The source is
  read on the motion engine's clock only while the meter is on screen, and the DOM is written in the engine's write
  phase. If you replace `source` with another, the old subscription is cleaned up. Under reduced motion a live source
  delivers two readings a second.
- **Channels:** with `channels` unset, a `source` or an array of two values gives a stereo pair (left and right
  columns); otherwise one column. Changing the count rebuilds the columns.
- **Scale:** `"linear"` places the value as it is. `"db"` converts the 0–1 level to decibels and places it between
  `floor` (default −48 dB) and 0 dBFS, the way studio meters read; that makes quiet sounds visible.
- **Zones:** each segment is classed `is-low`, `is-mid` or `is-high` by where its centre sits against `zones` (default
  amber from 70 %, red from 90 % of the meter).
- **Peak:** when the level drops, the peak segment holds for `peakHold` ms, then falls at 60 % of the meter per second
  (or jumps down at once with `motion={false}` or reduced motion).
- **Clip:** when the input level reaches the clip threshold, the channel's clip light turns on, `onClip(channel)` runs
  once, and it stays on until the light (an IconButton) is pressed; pressing resets every channel and calls
  `onClipReset`.
- All listeners, timers and the audio subscription belong to the component's owner and stop when it is removed.

## Props

- `value` — a number, or `[left, right]`, from `min` to `max`. Signal or accessor for a live value.
- `source` — a live sound instead of `value`: an `AudioSource` from `march/audio`, or what makes one (`"mic"`,
  `"demo"`, an `<audio>` / `<video>`, a `MediaStream`, an `AudioNode`, a number accessor).
- `channels` — `1` or `2`. Default: 2 with a `source` or a two-number `value`, else 1.
- `min` / `max` — the range of `value`. Default 0 and 1. Values outside are clamped.
- `orientation` — `"vertical"` (default, fills upward) or `"horizontal"` (fills from the inline start; mirrored in
  right-to-left text).
- `segments` — number of LEDs. Default 24 (minimum 2).
- `zones` — `[amberStart, redStart]` as fractions of the meter. Default `[0.7, 0.9]`.
- `colors` — three theme colour tokens for the zones. Default `["success", "warn", "danger"]`.
- `scale` — `"linear"` (default) or `"db"`. `floor` — the bottom of the dB scale. Default −48.
- `ticks` — a scale beside the bars: `true` for default marks (0, −3, −6, −12 … dB above the floor on `"db"`; five
  even marks from `min` to `max` on `"linear"`), or your own list of marks. Default off. `tickFormat(mark)` — the text
  of a mark (default: the number in the active locale).
- `peakHold` — ms the peak light holds before falling; `false` for no peak light. Default 1500.
- `clip` — `true` (lights at 0.99 of the range), a threshold 0–1, or `false` for no clip light. Default `true`.
- `labels` — channel letters under the bars: `true` (L / R in stereo, nothing in mono), your own texts, or `false`.
- `label` — accessible name. Default "Level". `channelNames` — spoken names of the stereo channels. Default
  `["left", "right"]`. `clipLabel` — the clip button's name. Default "Reset clip". All default texts are translated.
- `format(level, channel)` — the spoken value. Default: "−12 dB" on the dB scale, a percentage on linear.
- `variant` — `"console"` (default: a dark housing with glowing LEDs in every theme) or `"flat"` (the page's surfaces,
  no glow).
- `size` — bar thickness `"sm"`, `"md"` (default), `"lg"`. `length` — bar length in px or a CSS length (default 10rem
  vertical, full width horizontal). `gap` — px between segments (default 2).
- `motion` — `false`: the peak jumps instead of falling and the LEDs switch off without fading.
- `class` — extra classes on the root (`m-lm`).

## Events

- `onClip(channel)` — a channel reached the clip threshold (0 = left or mono, 1 = right). Called once per latch.
- `onClipReset()` — the clip light was pressed and went off.

## Example

```tsx
import { LevelMeter } from "march/data";
import { audioSource } from "march/audio";
import { Button, toast } from "march/ui";

function MicCheck(props: { cpu: number }) {
  // the microphone asks for permission when start() runs, so start it from a click
  const mic = audioSource("mic");
  return <div class="mixer">
    <Button on:click={() => mic.start()}>Turn on the microphone</Button>
    {/* decibels make quiet speech visible; the clip light warns when it is too loud */}
    <LevelMeter source={mic} channels={1} scale="db" floor={-60} ticks label="Microphone"
      onClip={() => toast("Too loud: move back from the microphone")} />
    {/* a plain number: one horizontal column with custom zones and no clip light */}
    <LevelMeter value={props.cpu} orientation="horizontal" segments={32} zones={[0.6, 0.85]} clip={false}
      variant="flat" label="CPU" />
  </div>;
}
```

## Accessibility and keyboard

Each channel is a `role="meter"` from 0 to 100, named by `label` ("Level, left" / "Level, right" in stereo), with a
spoken value ("−12 dB" or "45 %"). The ARIA value is written at most four times a second so a live sound does not
flood a screen reader; the last reading always lands. The LEDs, letters and scale are hidden from assistive
technology. The clip light is a real button with `aria-pressed` while lit: Tab reaches it, Enter or Space resets it.

## Common mistakes

- Giving `value` in percent (0–100) without `max={100}`: everything above 1 is clamped, the meter sits at the top.
- Calling `mic.start()` on page load: browsers only allow the microphone after a user gesture. Start it from a click.
- Setting `channels={2}` with a single number: both columns show the same value. Pass `[left, right]`.
- Expecting `ticks` on the "db" scale to be in `min`…`max`: on that scale marks are in dB (0, −6, −12 …).
- Hiding the clip light with CSS to "turn it off": use `clip={false}`, which also stops `onClip`.
