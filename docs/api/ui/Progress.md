`Progress` shows how far a task has come: a bar that fills from 0 to `max` as an upload, an import or a set-up wizard
advances, with an optional label above it ("Uploading report.pdf") and the percentage on the right. When the amount is
not known yet, leave `value` out and the bar becomes indeterminate: a short piece sweeps along the track, saying
"working" without promising a number. The same component also draws a thin progress line (reading progress, a slide
deck), a vertical rail, and a row of equal segments (steps of a wizard, stories that fill one after another on a
timer).

## When to use

- Work with a known size (bytes sent, rows imported, steps done): **Progress** with `value` and `max`.
- Work whose size is unknown but that will finish: Progress without `value` (indeterminate) when it occupies a bar's
  place; otherwise a **Spinner** or a **Loader**.
- A wizard's steps with names the person can click: **Steps**. Progress `segments` only shows how many
  are done.
- A share of a limit (storage used, seats taken) also fits a bar: give it `ariaLabel="Storage used"`. A score the
  person sets (stars) is **Rating**; a number with its trend is **Stat**.

## How it works

`Progress` runs once and builds `<div class="m-progress2">` with an optional head (label and value) and a track
(`role="progressbar"`) holding the fill. The percentage is a computed value from `value` and `max`, clamped to
0–100; when it changes only a CSS variable (`--m-progress`) on the fill is rewritten and the fill glides to the new
width (the clip-path transition). Nothing is re-rendered.

- `value`, `tone`, `label`, `ariaLabel` and `segments` may be signals or accessors. `max`, `size`, `showValue`,
  `colors` and `paint` are read once.
- `value` `null` / `undefined` (and no `segments`, no `fillRef`) gives the indeterminate state: class
  `is-indeterminate`, no `aria-valuenow`. With reduced motion the sweep stops.
- `variant="line"` scales the fill with a transform instead of clipping it, so a driver that writes `transform` every
  frame (a scroll listener, an animation) can own it; `fillRef` hands that driver the fill element.
- `segments` replaces the single fill with `n` equal parts. `value` counts full parts (`max` defaults to `n`): 2.5 of
  5 fills two parts and half of the third. Parts before the value get `is-done`, the current one `is-now`.
- With `segments` and `duration`, the current part fills over `duration` ms on the motion engine (loaded only then),
  and `onDone` fires when that fill really completes. `paused` holds it, a change of `value` or `run` restarts it, and
  removing the Progress cancels it. The timed fill keeps running with reduced motion, because it carries information.

## Props

- `value` — 0…`max`, or `null` / unset for indeterminate. Value or accessor. Values outside the range are clamped for
  the drawing; `aria-valuenow` reports what you passed.
- `max` — the value of a full bar. Default `100`, or the number of segments.
- `label` — text above the bar, also the bar's accessible name. Value or accessor.
- `ariaLabel` — the accessible name when there is no visible label. Default "Progress" (translated).
- `showValue` — `true` shows the rounded percentage on the right of the head; a function `(percent, value) => text`
  writes your own ("3 of 8 files").
- `valueText` — `(value, max) => string`, read by screen readers instead of the number (`aria-valuetext`).
- `tone` — `"primary"` (default), `"success"`, `"warn"`, `"danger"` or `"info"`: the fill colour. Value or accessor.
- `color` — a theme colour token for the fill (`"brand-blue"`, `"cat-3"`).
- `colors` — several colours: `"brand"` (the four brand colours, default of the HADİ theme), a list of tokens, or
  `"single"` to force one colour in a multicolour theme. `paint` lays them out: `"gradient"` (default), `"segments"`
  (equal colour bands) or `"cycle"` (the colours flow along the bar).
- `size` — track thickness: `"sm"`, `"md"` (default), `"lg"`, or a number of pixels.
- `variant` — `"bar"` (default) or `"line"` (a thin 3px line with a scaled fill).
- `orientation` — `"horizontal"` (default) or `"vertical"`: the track stands and fills from the top; give its parent a
  height.
- `track` — `false` removes the track behind the fill. `inverse` — a white fill on a translucent track, for use over
  photos and video (`color` still paints the fill).
- `smooth` — `false` follows the value at once, without the glide (for a value driven every frame).
- `decorative` — hides the bar from assistive technology when other text already says the progress.
- `fillRef` — `(fill) => void`: receives the fill element for an outside driver; the bar is then never indeterminate.
- `segments`, `duration`, `paused`, `run`, `onDone` — the segmented and timed fill described above.
- `class` — extra classes on the root.

## Events

`onDone()` fires once per timed segment, when its `duration` has fully run (not when it was cancelled, restarted or
the page could not animate). There are no other events: you drive the bar by changing `value`.

## Example

```tsx
import { Progress, Button } from "march/ui";

function Upload(props: { file: File; url: string }) {
  let $sent = 0;
  let $failed = false;
  const start = () => {
    const xhr = new XMLHttpRequest();
    // the bar follows the signal; only a CSS variable on the fill changes
    xhr.upload.onprogress = (e) => { $sent = e.loaded; };
    xhr.onerror = () => { $failed = true; };
    xhr.open("POST", props.url);
    xhr.send(props.file);
  };
  return <div>
    <Progress value={$sent} max={props.file.size} label={`Uploading ${props.file.name}`} showValue
      tone={$failed ? "danger" : "primary"}
      valueText={(v, max) => `${Math.round(v / 1024)} of ${Math.round(max / 1024)} kilobytes`} />
    <Button on:click={start}>Upload</Button>
  </div>;
}

// stories: five segments, the current one fills in 6 seconds, then the next story opens
function StoryBar(props: { count: number }) {
  let $index = 0;
  let $hold = false;
  return <div on:pointerdown={() => { $hold = true; }} on:pointerup={() => { $hold = false; }}>
    <Progress variant="line" inverse segments={props.count} value={$index} duration={6000} paused={$hold}
      onDone={() => { if ($index < props.count - 1) $index = $index + 1; }} ariaLabel="Stories" />
  </div>;
}
```

## Accessibility and keyboard

The track is `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax` and `aria-valuenow` (absent while
indeterminate), named by `label`, `ariaLabel` or "Progress". `valueText` gives a sentence instead of a bare number.
It is not focusable and has no keyboard behaviour. The fill mirrors in right-to-left layouts. Screen readers do not
announce every change of a progress bar; for "Upload complete", use a **LiveStatus** or `announce()` as well.
`decorative` hides the bar when a nearby text already states the progress.

## Common mistakes

- Passing a percentage while `max` is something else: `value={40}` with `max={500}` draws 8%. Pass the raw count and
  its `max`, or a percentage with the default `max`.
- Using `value={0}` while nothing is known yet: that is an empty bar, not an indeterminate one. Use `null`.
- Changing `max`, `size` or `showValue` through a signal: they are read once.
- A vertical Progress in a parent without a height: it collapses to nothing.
- Expecting `onDone` without `duration`: the timed fill (and its event) exists only for segments with a duration.
