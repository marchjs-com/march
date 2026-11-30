`EasingCurveEditor` lets a person shape an easing curve (how an animation speeds up and slows down) by dragging two
handles, and see the result move at once. The value is a CSS `cubic-bezier(x1, y1, x2, y2)` string, so it can go
straight into a CSS `transition`, March's `animate()` or a saved theme. With `name`, every change is also registered
in March's motion engine under that name, so any animation in the app can use the curve as `easing: "<name>"`. It is
meant for design tools, theme editors, animation inspectors and "motion settings" pages.

## When to use

- Let people design or tune an easing: **EasingCurveEditor**.
- Let people pick one of a few known easings: a **Select** or **RadioGroup** over `EASING_PRESETS` names.
- Edit a whole animation with keyframes over time: **KeyframeTimeline** (it embeds a compact EasingCurveEditor).
- Only convert between a CSS string and four numbers in code: `parseBezier` and `bezierCss`.

## How it works

The editor is a **Card** (`.m-ec`) with a plot, a side column and a preset row.

- The plot is an SVG: time runs left to right (x, 0–1), progress bottom to top (y). The thick curve goes from (0, 0)
  to (1, 1); the two handles are its control points. x is kept within 0–1; y may go from −0.6 to 1.6, which gives
  anticipation (dipping below 0) and overshoot (passing 1). The visible range grows with the curve and holds still
  while you drag, so the handle does not jump under the pointer.
- Dragging anywhere on the plot moves the nearer handle (or the one you pressed). Shift while dragging snaps y to steps
  of 0.05. Every move commits: numbers are rounded to three decimals, the value is written back (`bind:value` /
  `onChange`) as compact CSS (`cubic-bezier(.34, 1.56, .64, 1)`), and with `name` `defineEasing(name, css)` runs.
- The preview (`preview`) runs on the motion engine's frame clock, so global speed, "stop all" and reduced motion apply
  (under reduced motion it shows the end state). It loops forward and back every cycle (`duration` each way plus short
  holds), only while it is on screen. In `move` a ball travels with the curve next to a faint linear ball; `scale`
  grows a ball, `fade` fades it in. A marker also rides the curve in the plot.
- The side column also holds four number fields (x1, y1, x2, y2, always written with a dot) and the CSS line; with
  `name` a note shows how to use the registered curve.
- Presets are buttons with a thumbnail of their curve; the one equal to the current curve shows as pressed.
- An incoming `value` (a signal you change, a different preset name) is parsed and redrawn. A value `parseBezier`
  cannot read (for example `"steps(4)"`) is ignored and the curve stays as it was.

## Props

- `value` / `bind:value` — the curve: a `cubic-bezier(…)` string or an engine curve name (`"out"`, `"expo"`, `"back"`,
  `"ease-in"` …). Default `"cubic-bezier(.34, 1.56, .64, 1)"` (the engine's `back`). Changes are always written as
  `cubic-bezier(…)`.
- `onChange(css)` — called with the new CSS string on every change.
- `name` — register the curve in the motion engine under this name on every change. Unlike other form controls, here
  `name` is not a form field name.
- `presets` — the preset buttons: an array of `{ name, label?, value: [x1, y1, x2, y2] }`, or `false` for none.
  Default `EASING_PRESETS`.
- `preview` — `"move"` (default), `"scale"`, `"fade"` or `"none"`.
- `duration` — preview duration of one way in ms, default `900` (at least 200).
- `compact` — a small curve beside the numbers, presets in one scrolling row, no CSS line: for an inspector.
- `inputs` — the four number fields, default `true`.
- `cssLine` — the line showing the CSS value, default `true`.
- `nameNote` — the "Registered as …" note shown with `name`, default `true`.
- `grid` — the quarter lines of the plot, default `true` (the 0 and 1 axes always stay).
- `handleColors` — `[first, second]` colour tokens of the two handles. Default `brand-orange` and `brand-blue`.
- `labels` — your own words: `firstHandle`, `secondHandle`, `presets`, and functions `curve(css)`,
  `handleValue(time, progress)`, `controlPoint(axis)`, `registered(name)`. Any subset; the rest stay translated.
- `readonly` / `disabled` — the curve cannot be changed (no drag, no keys, presets disabled); `disabled` also takes
  the handles out of the Tab order.
- `aria-label` — the editor's accessible name (default "Easing curve editor"). `class`, `m:color` as usual (the colour
  tints the curve glow, the preview ball, the marker and the picked preset).

## Events

`onChange(css: string)` on every edit (drag step, key press, number change, preset click). There is no separate
"drag end" event.

## Example

```tsx
import { EasingCurveEditor, Button } from "march/ui";
import { animate } from "march/motion";

function MotionSettings() {
  let $ease = "out";
  let card: HTMLElement | undefined;
  // replay a sample animation with the registered curve
  const play = () => card && animate(card, { transform: ["translateY(24px)", "none"], opacity: [0, 1] },
    { duration: 600, easing: "app-enter" });
  return <section>
    <EasingCurveEditor bind:value={$ease} name="app-enter" preview="move" />
    <p>Saved value: <code>{$ease}</code></p>
    <Button on:click={play}>Play sample</Button>
    <div class="sample" bind:this={card}>Card</div>
  </section>;
}
```

## Accessibility and keyboard

Each handle is a focusable `role="slider"` with a name ("First handle" / "Second handle") and a value text ("time .33,
progress 1"). Arrow keys move the focused handle by 0.01 (Shift: 0.1), Page Up / Page Down move it by 0.1 in
progress. The four numbers are labelled fields, so the curve can be set exactly without a pointer. The plot has the CSS
value as its label; the preview is decorative (`aria-hidden`). Time runs left to right in every writing direction.

## Common mistakes

- Expecting the value to stay a preset name: after the first edit it becomes `cubic-bezier(…)`.
- Giving `name` an existing engine name such as `"out"`: the editor redefines it for the whole app.
- Storing the value as four numbers by hand: store the CSS string, and use `parseBezier` / `bezierCss` to convert.
- Passing a `steps()` or `spring()` easing as `value`: the editor edits cubic-bezier curves only and ignores it.
