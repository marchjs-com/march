`Knob` is a rotary control for values you turn rather than slide: gain, balance, EQ bands, filter cut-off, a timer. Drag up (or towards the inline end) to raise it, or around it with `drag="circular"`. The wheel and the keys work too, Shift makes finer steps, and a double click resets the value to `default`.

## When to use

- Audio and instrument-like controls, where a round dial is the familiar shape.
- Small, dense panels where a slider takes too much room.
- A value people should read exactly: add a number field next to it, or use `Slider`.

## How it works

It has the shared control props of every March form control. Use it with `bind:value`, a signal, or `value` plus `onChange`. The range is `min` to `max` in `step` units; `bipolar` draws the arc from the centre (balance, plus or minus dB); `sweep` is the angle of the arc; `ticks` draws marks; `arc` and `pointer` change the look. `drag` is `"linear"` (up and down, in the reading direction) or `"circular"`, `sensitivity` scales the drag and `wheel` turns on the mouse wheel. `onCommit` fires when a drag or a key press ends, so you can save once instead of on every move. The role is a slider, with a label for screen readers that you can change with `roleDescription`.

## Props

It shares the control props of every March form control (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) and adds:

- `min`: Smallest value (default 0).
- `max`: Largest value (default 100).
- `step`: Step between values (default 1); keys move one step.
- `default`: The value a double click (and Delete) resets to (default: the centre when bipolar, else `min`).
- `bipolar`: The arc grows from the centre (0, or the middle of the range): balance, EQ gain, pan.
- `sweep`: Degrees the knob turns from `min` to `max` (default 270).
- `size`: "sm" (40 px), "md" (56 px, default), "lg" (80 px) or a size in px.
- `color`: Theme colour of the arc and the pointer.
- `label`: Visible name under the knob (also its accessible name); a node works too.
- `format`: Text of the value under the knob (default the number).
- `showValue`: The value under the knob: `false` removes it.
- `valueText`: Spoken value (`aria-valuetext`), e.g. `(v) => v + " dB"`; default: `format` when it gives text.
- `ticks`: Tick marks around the knob: a count (2+), or 0 / false for none (default 0).
- `arc`: The value arc: `false` hides it (the track too).
- `pointer`: The mark on the cap: "line" (default), "dot", `false`, or your own node.
- `drag`: How a drag turns it: "linear" (default: up or toward the inline end raises) or "circular" (follow the pointer around).
- `sensitivity`: Pixels of linear drag for the whole range (default 200); Shift drags ten times finer.
- `wheel`: The mouse wheel turns it while the pointer is over it (default true); Shift is finer.
- `motion`: Motion of the cap and arc: on (default, a spring glide), or `false` / "none" (jump). Reduced motion always jumps.
- `roleDescription`: Spoken role name (default "knob").
- `onCommit`: Called once when a change is finished (drag released, key, wheel step, reset), after `onChange`.

## Example

```tsx
import { Knob } from "march/ui";

let $gain = 0;
export const Gain = () => <Knob bind:value={$gain} min={-12} max={12} step={0.5} default={0} bipolar label="Gain" />;

let $cutoff = 800;
export const Cutoff = () => (
  <Knob bind:value={$cutoff} min={20} max={20000} label="Cut-off" drag="circular" onCommit={(v) => save(v)} />
);
```

## Common mistakes

- Expecting the double click to reset to `min`: it resets to `default` (the middle of the range is not assumed).
- Saving on every `onChange` while dragging: use `onCommit`.
- Using it where people need an exact number: show the value (`showValue`) or offer a text field.
