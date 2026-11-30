`frame(fn)` runs a function once on the **next animation frame of the motion clock** and gives you a function to cancel
it. It is the motion engine's version of `requestAnimationFrame`: a component that needs "after the browser applies my
changes, before the next paint" uses it, and gets global speed, pause and slow motion for free.

## When to use

- Batching DOM reads and writes: a scroll or pointer handler records the latest value and calls `frame(update)` once,
  and the work happens at most once per frame.
- Running something after layout has settled, one frame from now.
- Anything repeating every frame: use `frameLoop()`. Measuring the frame rate: `frameMonitor()`.
- A plain animation of a value or element: `animate()`; you do not need to schedule frames yourself.

Do not call `requestAnimationFrame` directly in components: such a loop ignores the global speed, "pause all" and the
test clock.

## How it works

`frame` queues `fn` on the engine's shared clock. On the next tick the clock calls `fn(time)` where `time` is the clock
time in ms (scaled by the global speed, frozen while motion is paused). It runs only once; call `frame` again to
schedule another. The returned function removes `fn` from the queue if it has not run yet; calling it afterwards does
nothing.

## Parameters

- `fn` (`(t: number) => void`): the work to do; `t` is the clock time in milliseconds.

## Returns

`() => void`: cancels the pending call.

## Example

```tsx
import { frame } from "march/motion";

export function PointerGlow() {
  let el: HTMLDivElement;
  let x = 0, y = 0, pending = false;
  const paint = () => { pending = false; el.style.setProperty("--x", `${x}px`); el.style.setProperty("--y", `${y}px`); };

  return (
    <div
      bind:this={el}
      class="glow"
      on:pointermove={(e) => {
        // Many events per frame, one write per frame
        x = e.offsetX; y = e.offsetY;
        if (!pending) { pending = true; frame(paint); }
      }}
    />
  );
}
```

## Common mistakes

- Expecting `fn` to keep running every frame: it runs once. Use `frameLoop()` for a loop.
- Forgetting to cancel in a cleanup when the component can go away before the frame: keep the returned function and
  call it (for example in `onCleanup`).
- Assuming `t` is `performance.now()`: it is the engine's clock, which can be slowed or paused.
