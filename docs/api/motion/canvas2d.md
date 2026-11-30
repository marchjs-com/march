`canvas2d(canvas, draw, state)` turns a 2D canvas into something the motion engine can animate. You describe the scene
as a plain object of numbers (`{ phase: 0, amp: 20 }`) and a `draw(state, ctx)` function that paints it. Then you
animate the fields of `state` with a `timeline()` and the engine redraws the canvas once per frame, after all fields are
updated. Because it is the same engine, speed, "pause all" and reduced motion apply to the canvas as well.

## When to use

- Procedural or particle animation that is too heavy or not expressible as DOM and CSS (waves, charts that morph,
  generative backgrounds): **canvas2d**.
- Animating numbers you draw yourself without the engine's timing, easing and timeline: still use `canvas2d`, instead
  of a private `requestAnimationFrame` loop.
- A 3D or shader scene: the engine's `webgl()` target works the same way.
- Elements and their CSS: `animate(el, ...)` directly.

## How it works

`canvas2d` returns a target object (`state`, `ctx`, `canvas`, `draw()`) that carries its own driver. Add it to a
`timeline()` with `.add(target, { field: [from, to] }, options)` and name the state fields as properties.

- Numbers, arrays and colour strings in `state` are interpolated in place (no allocation per frame).
- After the fields of the frame have been written, the driver calls your `draw(state, ctx)` once. It does not clear the
  canvas for you: start with `ctx.clearRect(...)`.
- The scene is not drawn while the canvas is off screen (the engine checks the canvas's visibility).
- `target.draw()` repaints immediately; call it after a resize.

## Parameters and returns

- `canvas`: an `HTMLCanvasElement`, an `OffscreenCanvas`, or an already created 2D context. A canvas gets its `"2d"`
  context from `getContext`.
- `draw(state, ctx)`: paints the current state.
- `state`: the object of animated fields and their initial values; the same object is passed to `draw`.
- Returns a `Canvas2DTarget`.

## Example

```tsx
import { timeline, canvas2d } from "march/motion";

// An action: runs with the <canvas> element and its cleanup runs when the element is removed
function wave(canvas: HTMLCanvasElement) {
  const target = canvas2d(canvas, (s, ctx) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    for (let x = 0; x <= canvas.width; x += 4) {
      ctx.lineTo(x, canvas.height / 2 + Math.sin(x / 30 + s.phase) * s.amp);
    }
    ctx.stroke();
  }, { phase: 0, amp: 20 });

  // Loop forever; the engine redraws once per frame
  const run = timeline()
    .add(target, { phase: [0, Math.PI * 2], amp: [10, 40] },
      { duration: 2000, iterations: Infinity, direction: "alternate" })
    .play();
  return () => run.cancel();
}

const Wave = () => <canvas use:wave width={400} height={120} />;
```

## Common mistakes

- Forgetting to clear the canvas in `draw`; each frame paints over the last.
- Reading `state` fields that you never declared: only fields present in `state` have a start value.
- Writing a private `requestAnimationFrame` loop beside it: that bypasses the global pause and speed.
