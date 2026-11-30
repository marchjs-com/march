`frameLoop(fn)` calls a function **on every frame** of the motion clock until you stop it, passing the time since the
previous frame. It is how a component runs its own drawing loop (a canvas animation, a particle field, a custom
visualizer) without a private `requestAnimationFrame`: the loop follows the global speed, "pause all", slow motion and
the visibility rules of the whole engine.

## When to use

- A canvas or WebGL drawing loop inside a component.
- Physics or simulation that advances by `dt` every frame.
- A value that is not a clean "from A to B over a duration": there is no end, so `animate()` does not fit.
- A one-off "do this next frame": `frame()`. A fixed tween of numbers or properties: `animate()` /
  `animateValue()`.

## How it works

`fn(dt)` is registered in the render phase of the shared clock, the phase after values are written, which is right for
drawing. `dt` is in **clock milliseconds**: it is scaled by the global speed (half speed gives half-size steps) and no
calls happen while motion is paused. Use `dt`, not wall-clock time, for movement, so your loop obeys the controls.

The loop is not tied to any owner: it keeps running until you call the returned function. A component must stop it
when it is removed.

## Parameters

- `fn` (`(dt: number) => void`): called every frame with the milliseconds elapsed on the clock since the last call.

## Returns

`() => void`: stops the loop.

## Example

```tsx
import { frameLoop } from "march/motion";

// A `use:` action: runs with the element, and the function it returns runs when the element is removed
function dot(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let x = 0;
  // The loop belongs to no owner: returning `stop` ends it with the element
  return frameLoop((dt) => {
    // Speed in px per ms times dt: the same pace at any frame rate, and it obeys the global speed
    x = (x + 0.12 * dt) % canvas.width;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.arc(x, canvas.height / 2, 8, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function Dots() {
  return <canvas width={320} height={80} use:dot />;
}
```

## Common mistakes

- Not stopping the loop on cleanup: it keeps running (and drawing on a detached canvas) forever.
- Moving by a fixed amount per call (`x += 2`): speed then depends on the frame rate. Multiply by `dt`.
- Writing your own `requestAnimationFrame` instead: it ignores "pause all" and the speed setting.
- Expecting it to run under reduced motion as a special case: it is a general loop; check `reducedMotion()` yourself if
  your drawing is decorative.
