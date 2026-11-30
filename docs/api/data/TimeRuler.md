`TimeRuler` is the ruler that sits above a timeline: tick marks, time labels ("0s", "0.25s", "0.5s"…) and a playhead
line that shows the current time. Read-only it simply shows where a run, an animation or a recording is. Give it
`onSeek` and it becomes a scrubber: pressing anywhere on the ruler jumps there, dragging scrubs, and the playhead is a
keyboard slider. Rows drawn under the ruler (tracks, keyframes, spans of a trace) line up with it through
`timePercent(ms, duration)`.

## When to use

- The time axis of an animation editor, a video or audio track, a performance trace: **TimeRuler**.
- A plain playback position bar with no ticks (a music player): a **Slider** or **Progress** is simpler.
- Dates on a calendar scale (days, weeks): **Gantt** or a chart's time axis.
- Ticks for your own drawing without the component: `timeTicks(duration)`.

## How it works

`TimeRuler` runs once and renders a `.m-time-ruler` box with a rail of ticks and, when `value` is set, a playhead.

- The ticks are a computed list from `timeTicks(duration, { step, major, minor })` (or your own `ticks` function).
  When `duration`, `step` or `major` change (they accept accessors), the rail is redrawn. Each tick is positioned with
  the CSS variable `--m-time-ruler-at` set to `timePercent(at, duration)`.
- Labels that would collide step aside: after each draw and on every resize, the ruler keeps the first label and every
  k-th one that fits (the smallest k with no overlap), plus the last when there is room; the others are hidden
  (`is-quiet`). A label that would run past the right edge is drawn before its tick (`is-end`).
- The playhead is built once per appearance. A moving `value` only changes its position, so it keeps focus and an
  active drag. It disappears while `value` is `null` / `undefined` or `head={false}`.
- With `onSeek`, the rail and the playhead are drag targets (drag behavior `track`): a press calls `onSeekStart`, then
  every move calls `onSeek(ms)`, clamped to 0…duration and passed through `snap` when given. The ruler never moves
  the playhead itself: you set `value` from your player.
- The size observer and the drag listeners belong to the component's owner and stop when it is removed.
- `--m-time-ruler-reach` (CSS, default 0) makes the playhead line run below the ruler, across the rows of a timeline.

## Props

- `duration` — the time across the ruler, in ms. Required. Number or accessor.
- `value` — the playhead position in ms; `null` / `undefined` means no playhead.
- `onSeek(ms)` — makes the ruler seekable and the playhead a slider; called with the time to jump to.
- `onSeekStart()` — a drag or a key press starts; pause playback here.
- `step` — minor tick distance in ms. Default: picked for the duration (at most about 40 ticks).
- `major` — labelled tick distance in ms. Default: picked for the duration (at most about 8 labels).
- `minor` — `false` removes the unlabelled ticks between labels. Default `true`.
- `ticks` — `(duration) => { at, major?, label? }[]`: your own ticks instead of the computed ones. A tick with `label`
  shows that label even when not major.
- `format(ms)` — label of a major tick. Default: seconds such as `"1.5s"`.
- `valueText(ms)` — the playhead's spoken value. Default `"1.50 s"`.
- `snap(ms, event)` — round a dragged time (to frames, to a grid); the pointer event tells you modifier keys.
- `keyStep` — ms one arrow key moves the playhead. Default 100; Shift moves ten times as far.
- `head` — `true` (default), `false`, or a node used as your own grip.
- `headClass` — an extra class on the playhead.
- `labels` — `{ ruler?, playhead? }`: accessible names. Defaults "Time ruler" and "Playhead" (translated).
- `class` — extra classes on the ruler.

The playhead colour is the accent; set it with the common prop `m:color="brand-orange"`.

## Events

- `onSeek(ms)` — on every press, drag move and key press of a seekable ruler.
- `onSeekStart()` — once at the start of a drag, and before each key press handled by the playhead.

## Example

```tsx
import { TimeRuler, timePercent } from "march/data";

function AnimationTrack(props: { player: { time: () => number; seek: (ms: number) => void; pause: () => void } }) {
  const duration = 2000;
  const keyframes = [0, 400, 1250, 2000];
  return <div class="track" style="--m-time-ruler-reach: 48px">
    <TimeRuler
      duration={duration}
      value={props.player.time()}
      onSeekStart={props.player.pause}
      onSeek={props.player.seek}
      // snap to 60 fps frames, or to 100 ms with Shift held
      snap={(ms, e) => (e.shiftKey ? Math.round(ms / 100) * 100 : Math.round(ms / (1000 / 60)) * (1000 / 60))}
      m:color="brand-orange"
    />
    <div class="keys">
      {keyframes.map((at) => <span class="key" style={`inset-inline-start: ${timePercent(at, duration)}`} />)}
    </div>
  </div>;
}
```

## Accessibility and keyboard

Read-only, the ruler is decoration (`aria-hidden="true"`): write the current time as text where it matters. Seekable,
it is a `role="group"` named "Time ruler", and the playhead is a `role="slider"` with `aria-valuemin` 0,
`aria-valuemax` the duration, `aria-valuenow` in ms and the spoken `aria-valuetext`. Keys on the focused playhead:
← → (mirrored in right-to-left text) and ↑ ↓ move by `keyStep`, Shift ten times as far; PageUp / PageDown move ten
steps; Home and End jump to the ends. The grip shows a focus ring.

## Common mistakes

- Expecting the playhead to move when dragged without updating `value`: the ruler only reports through `onSeek`.
- Giving `duration` in seconds: every time in TimeRuler is in milliseconds.
- Placing rows with your own maths instead of `timePercent`: they drift from the ticks when the duration changes.
- Writing `color="…"`: there is no `color` prop; use `m:color`.
- Choosing `major` that is not a multiple of `step`: majors only land on minor positions, so some labels disappear.
