`onFrame(fn, options?)` calls your function on every frame of the motion engine's shared clock until you stop it. It is
the low-level hook for things that need to be recomputed continuously: a canvas or WebGL render loop, a physics step, a
hand-written animation, a monitor. Every `animate()` and spring in March runs on this same clock, so your loop stays in
step with them and obeys the global speed, "pause all" and background-tab throttling.

## When to use

- A custom loop that has no end value: particles, a game tick, a canvas redraw: **onFrame**.
- Tweening between two values: **animate** / **animateValue**; they stop themselves when done.
- Something that happens once, next frame: **nextFrame**.
- Reacting to a signal change: an effect, not a loop.

## How it works

The engine has one `requestAnimationFrame` loop. Each frame it runs four phases in order: `"read"`, `"update"`,
`"write"`, `"render"`. `onFrame` registers `fn` in the phase you pick (default `"update"`) and wakes the loop. The loop
sleeps again when nothing is registered, and the browser stops it in background tabs.

`fn(time, dt)` receives the clock time in ms and the ms since the previous frame. Both are scaled by the global speed
and slow motion, so a loop that moves things by `dt` follows `motion.config({ speed: 0.5 })` automatically. While
motion is paused (`motion.pauseAll()`) a normal loop is not called at all. With `essential: true` it keeps running while
paused, and then receives real, unscaled time: use that for things that must keep working, such as a scroll
measurement, an FPS monitor or a progress indicator. An error thrown by `fn` is logged with `console.error` and the loop
continues.

## Parameters

- `fn` - `(time: number, dt: number) => void`.
- `options.phase` - `"read"`, `"update"` (default), `"write"` or `"render"`. Reads (measuring the DOM) go to `"read"`,
  DOM writes to `"write"`, canvas or WebGL drawing to `"render"`, state maths to `"update"`.
- `options.essential` - `true` keeps calling `fn` while motion is paused, with unscaled time. Default `false`.

## Returns

A stop function. It removes `fn` from the loop; when no function is left the clock goes back to sleep.

## Example

```tsx
import { onFrame } from "march/motion";

// an action: it gets the canvas element and returns its cleanup
function orbit(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let angle = 0;
  // update: advance the state with dt, so the speed does not depend on the frame rate
  const stopUpdate = onFrame((_, dt) => { angle += dt * 0.002; });
  // render: draw what update computed
  const stopRender = onFrame(() => {
    ctx.clearRect(0, 0, 200, 200);
    ctx.beginPath();
    ctx.arc(100 + Math.cos(angle) * 60, 100 + Math.sin(angle) * 60, 8, 0, Math.PI * 2);
    ctx.fill();
  }, { phase: "render" });
  return () => { stopUpdate(); stopRender(); };
}

const Orbit = () => <canvas use:orbit width={200} height={200} />;
```

## Common mistakes

- Moving by a fixed amount per call (`x += 2`) instead of by `dt`: the speed then depends on the screen's refresh rate
  and ignores the global speed.
- Never calling the returned stop function: the loop keeps the clock awake and runs forever. Stop it in `onCleanup`.
- Reading layout in the `"write"` phase: pick `"read"` for reads so they do not interleave with writes.
- Using `essential` for decoration: it keeps running while the user paused motion, so keep it for information.
