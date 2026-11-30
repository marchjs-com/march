`KeyframeTimeline` is an editor for animations drawn on a time axis. You give it a model (a duration and a list of
tracks, each track animating one property of one named target through keyframes) and it shows a transport bar (play,
pause, loop, speed), a ruler you scrub, one lane per track with its value curve and draggable keyframe diamonds, a
preview stage where the targets move, and an inspector to edit the selected keyframe. What you see is what the motion
engine plays: the values are sampled with the engine's own easings, so a track looks in the editor as it runs in your
app.

## When to use

- A tool where people author motion by hand (an animation editor, an intro builder, a theme or game studio): use
  **KeyframeTimeline** and keep its `value` model in your document.
- Tuning one easing curve only: use **EasingCurveEditor** (the timeline embeds one per keyframe).
- Playing an animation from code, with no editor: use the engine itself (`timeline()` from `march/motion`). The model
  can be turned into that code with `timelineCode(model)`.
- Showing a scrub bar over a video or audio: use **TimeRuler** or a Slider, not a whole timeline.

## How it works

The model is a plain object: `{ duration, tracks }`. A track is `{ id, target, prop, color?, keys }`; `prop` is one of
`"x"`, `"y"` (px), `"scale"`, `"rotate"` (deg) or `"opacity"`; `keys` are `{ at, value, easing? }` with `at` in
milliseconds. The `easing` of a keyframe is the curve of the segment that **ends** at it, default `"in-out"`. Tracks that
share a `target` animate the same preview element.

`value` works like every March control: `bind:value={$model}`, a signal, a live `value` with `onChange`, or an initial
value. The component never mutates your object: each edit (a drag, a typed number, an added or deleted keyframe, a new
easing) calls `onChange` / the setter with a fresh model. Without a model it starts with `{ duration: 2000, tracks: [] }`.

- Playback runs on a motion-engine `Playback`, so the global speed, "stop all" and reduced motion apply. `loop`
  (default true) restarts at the end; `autoplay` starts when shown. The playhead, the stage and the lane highlights are
  painted from one clock; the lanes are redrawn only when tracks or keyframes are added or removed, so a drag keeps its
  pointer.
- Keyframes snap to `snap` milliseconds (default 50, `0` = free). Holding Alt while dragging or double-clicking also
  disables snapping. Double-click a lane to add a keyframe at that time (its value is read from the curve there). The
  last keyframe of a track cannot be deleted.
- The stage shows one preview element per target (a labelled pill in the target's colour). `renderTarget(name)`
  returns your own element, for example the real logo; the component drives it with CSS variables (`--m-kt-x`, `-y`,
  `-s`, `-r`, `-o`).
- `readonly` / `disabled` lock every edit; playing and scrubbing still work.

## Props

- `value` / `bind:value` / `onChange` — the model (see above).
- `renderTarget` — `(name) => Element`, your own preview element for a target.
- `snap` — snap step in ms (default 50).
- `autoplay` — start playing when shown (default false). `loop` — loop playback (default true).
- `stage` — the preview stage over the lanes (default true).
- `transport` — the playback bar: `true`, `false`, or an array of the parts to keep from `"play"`, `"start"`, `"loop"`,
  `"time"`, `"speed"`. The Space key still plays and pauses when the bar is hidden.
- `speeds` — the speed choices (default `[0.25, 0.5, 1, 2]`).
- `inspector` — the keyframe inspector under the lanes (time, value, delete, easing; default true). `hint` — the line
  shown in its place while nothing is selected (default true).
- `curves` — the small value curve drawn in each lane (default true).
- `labels` — your own texts (`timeline`, `playback`, `play`, `pause`, `start`, `loop`, `speed`, `playhead`, `hint`, `time`,
  `value`, `remove`, `easing`, and the functions `keyframe(number, target, prop)` and `lane(target, prop)`).
- `readonly`, `disabled`, `aria-label`, `class` — the usual common props.

## Example

```tsx
import { KeyframeTimeline, timelineCode, type TimelineModel } from "march/ui";

function IntroEditor() {
  let $model: TimelineModel = {
    duration: 2400,
    tracks: [
      // the logo slides in from the left and fades up
      { id: "logo-x", target: "logo", prop: "x", keys: [{ at: 0, value: -120 }, { at: 800, value: 0, easing: "out" }] },
      { id: "logo-o", target: "logo", prop: "opacity", keys: [{ at: 0, value: 0 }, { at: 600, value: 1 }] },
      { id: "tag-s", target: "tagline", prop: "scale", keys: [{ at: 600, value: 0.6 }, { at: 1400, value: 1, easing: "back" }] },
    ],
  };
  return <section>
    <KeyframeTimeline bind:value={$model} snap={50} />
    {/* the engine code of what the editor plays */}
    <pre>{timelineCode($model)}</pre>
  </section>;
}
```

## Accessibility and keyboard

The root is a labelled group. Each keyframe is a focusable `role="slider"` (its time is the value) with a name such as
"Keyframe 2 of logo x": Left / Right move it by one snap step (Shift: ten steps), Home / End go to the start / end,
Enter puts the playhead on it, Delete or Backspace removes it. Space plays and pauses unless focus is in a field.
The ruler is a slider too (arrow keys scrub one frame, Shift ten). The stage is hidden from screen readers; it only
mirrors the model.

## Common mistakes

- Reading the easing as belonging to the key's start: it belongs to the segment that ends at the key. The first key's
  easing is never used.
- Two tracks with the same `target` and `prop`: the later one wins in the preview. One track per property.
- Unsorted or duplicate `at` values are tolerated (they are sorted when sampled), but two keys at the same time make a
  jump, not a curve.
- Expecting values outside the editable range to be rejected: the inspector clamps typed values to `PROP_RANGE`, but
  a model you pass in is used as it is.
- Mutating `$model.tracks[0].keys.push(...)` in place: assign a new object so the editor sees the change.
