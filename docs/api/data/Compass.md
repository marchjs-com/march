`Compass` shows a heading (a direction in degrees, 0 = north, clockwise) on a compass rose. It reads in one of two
ways. In `mode="rose"` (default) the rose turns under a fixed lubber line at the top, as in a ship's or an aircraft's
compass: the heading is whatever sits under the line. In `mode="needle"` the rose stays still and a two-tone needle
turns on it, as on a hiking compass or a wind dial. Cardinal letters come in the page's language, a bearing marker can
show a course to steer, and a rolling readout says "045° NE". The card moves on a damped spring and always takes the
short way round.

## When to use

- A heading of a ship, aircraft, drone or vehicle; a map's orientation; a wind direction: **Compass**.
- An angle that is not a direction (a valve position, a dial setting): **Gauge** with `sweep={360}`.
- A heading inside a sentence or a table: format it as text with `normHeading` and your own letters.
- Pitch and bank: **AttitudeIndicator**.

## How it works

Compass is a Gauge with a wrapping 0–360° scale from north (`sweep={360}`, `start={0}`, `wrap`). The rose mode uses
Gauge's `turn` (the scale turns by `-heading` under the fixed line); the needle mode uses two silent Gauge `needles`
(a coloured north half and a muted south half); the bearing marker is Gauge's `peak` mark placed at a number; the
readout is a CountRoll.

- The heading is read from `heading` (live), and any number works: `-90` is west, `450` is east. Internally it is kept
  continuous with `unwrap`, so 350° → 10° turns 20° forward, never 340° back.
- Ticks: with `points={4}` a major tick every 30° labelled N, E, S, W at the cardinals and 3, 6, 12, 15… (tens of
  degrees) between; with `points={8}` a major tick every 45° labelled N, NE, E, SE…
- The readout and the spoken value show the heading rounded to whole degrees, padded to three digits, with the nearest
  point name: "045° NE".
- `motion={false}` or reduced motion turns the card at once.

## Props

- `heading` — degrees, 0 = north, clockwise; any number (required; live).
- `mode` — `"rose"` (default) or `"needle"`. Live.
- `bearing` — a course to steer, marked on the rose in degrees; `null` for none. It is also added to the accessible
  name ("Compass, bearing 120° E").
- `points` — `4` (default) or `8`. Also decides how many names the readout uses.
- `cardinals` — your own point names from north, clockwise (4 or 8 entries): `["K", "D", "G", "B"]`. Default: the
  translated N, E, S, W (and NE, SE, SW, NW).
- `readout` — `true` (default, rolling "045° NE"), `(heading) => node` (heading is 0–360), or `false`.
- `color` — theme colour token of the north needle, the lubber line and the bearing marker. Default `"danger"`.
- `size` — width in px. Default 220.
- `parts` — turn parts off: `face`, `ticks`, `labels`, `lubber`, `bearing`, `readout`, `hub`, `glass`. Read once.
- `motion` — `false` / `"none"`: no animation.
- `label` — accessible name. Default "Compass".
- `class` — extra class on the root (`m-compass`, plus `m-compass-rose` or `m-compass-needle`).

## Example

```tsx
import { Compass } from "march/data";
import { Segmented } from "march/ui";

function Navigation(props: { heading: () => number; course: () => number | null }) {
  let $mode: "rose" | "needle" = "rose";
  return <div class="nav">
    {/* the rose turns under the lubber line; the bearing marker shows where to steer */}
    <Compass heading={props.heading} bearing={props.course} points={8} mode={$mode} label="Heading" />
    <Segmented bind:value={$mode} size="sm" aria-label="Compass mode" options={[
      { value: "rose", label: "Rose" },
      { value: "needle", label: "Needle" },
    ]} />
  </div>;
}
```

## Accessibility and keyboard

The inner dial is a `role="meter"` from 0 to 360 whose value text is the heading in words ("045° NE"), updated at most
four times a second; the bearing is part of its name. The compass is not focusable and has no keyboard interaction.
Reduced motion turns the card without the spring.

## Common mistakes

- Expecting `heading={370}` to be a bug: any number is fine and is shown as 010°.
- Giving 4 `cardinals` with `points={8}` (or 8 with `points={4}`): the names decide the readout's point names, the
  `points` prop decides the ticks; keep them consistent.
- Showing a wind direction with the rose mode: a wind dial usually keeps north up. Use `mode="needle"`.
- Changing `parts` after mount: it is read once.
