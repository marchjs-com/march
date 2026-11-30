`frameMonitor()` watches how smoothly the page is running and reports it as signals: frames per second, dropped frames
and long tasks. It is a measuring tool for developer panels, performance tests and "why is my animation janky?"
investigations, not something an end user sees.

## When to use

- A debug overlay that shows the live FPS.
- A test or benchmark that plays an animation and then asserts that few frames were dropped.
- Finding out whether jank comes from slow frames (`drops`) or from one long blocking script (`longTasks`, `longest`).
- Just scheduling work per frame: `frame()` / `frameLoop()`.

## How it works

It subscribes to the shared clock in the `read` phase and marks itself *essential*, so it keeps measuring under reduced
motion. Each frame it compares the real time (`performance.now()`) with the previous frame:

- `frames()` counts frames since the start or the last `reset()`.
- A frame that took longer than 1.5 × `interval` counts its missing frames as **drops**: a 50 ms frame at a 16.7 ms
  interval adds 2. Gaps of one second or more are ignored (a background tab, a debugger pause).
- `fps()` is recomputed every 500 ms from the frames in that window, so it is `0` until half a second has passed.
- `longTasks()` and `longest()` come from a `PerformanceObserver` for `longtask` entries (tasks over 50 ms). Browsers
  that do not support it (anything that is not Chromium-based) simply report 0.

`fps()`, `longTasks()` and `longest()` are reactive (read them inside an effect or JSX and the view updates); `drops()`
is reactive too, and returns the running count. `frames()` is a plain number.

## Parameters

- `options.interval` (ms, default `1000 / 60`): the frame time you expect. Use `1000 / 120` on a 120 Hz target.

## Returns

A `FrameMonitor`: `fps()`, `drops()`, `longTasks()`, `longest()` (ms, rounded), `frames()`, `reset()` (zero the
counters) and `stop()` (unsubscribe and disconnect the observer).

## Example

```tsx
import { onCleanup } from "march";
import { frameMonitor } from "march/motion";

export function FpsBadge() {
  const m = frameMonitor();
  // The monitor keeps measuring until stopped
  onCleanup(() => m.stop());
  return (
    <output class="fps">
      {m.fps()} fps · {m.drops()} dropped · {m.longTasks()} long tasks
    </output>
  );
}
```

## Common mistakes

- Forgetting `stop()`: the monitor keeps subscribing to every frame.
- Reading `fps()` right after creating the monitor: it shows 0 for the first half second.
- Treating `longTasks()` as a guarantee: on browsers without the Long Tasks API it is always 0.
- Leaving it enabled in production for every visitor: it is a development tool.
