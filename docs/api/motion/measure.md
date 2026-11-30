`measure(fn)` queues a function that reads the page (element sizes, positions, scroll offsets) and runs it once, in the
read phase of the next animation frame. Reading layout is cheap by itself and writing styles is cheap by itself, but
alternating them makes the browser recalculate layout again and again ("layout thrashing"). The motion engine's single
clock runs every frame in four phases (read, update, write, render); `measure` puts your read in the first one, so it
always sees the page before any `mutate` of the same frame has changed it.

## When to use

- You need `getBoundingClientRect()`, `offsetWidth`, `scrollTop` or `getComputedStyle()` of an element and will change
  other elements right after: read inside `measure`, write inside `mutate`.
- A read that should repeat every frame: **onFrame** with `{ phase: "read" }`.
- A one-off job in another phase or with the frame's `time` and `dt`: **nextFrame**.
- Writing styles or attributes: **mutate**.

## How it works

`measure(fn)` is `nextFrame(fn, "read")`. The function is added to a queue and the clock is woken if it was asleep. On
the next frame it is called once and forgotten. An error thrown inside is caught and logged with `console.error`; it
does not stop the other callbacks of the frame. Queued work runs even while motion is paused: pausing only freezes
animation time, not your measuring.

Work queued during an earlier phase of the same frame runs in that frame. So a `mutate` called from inside a `measure`
callback runs a few milliseconds later in the same frame (read, then write), while a `measure` called from inside a
`mutate` has to wait for the next frame.

## Parameters

- `fn` - `() => void`, the read to run. It is really called with `(time, dt)` like every frame function, but a plain
  `() => void` is what you normally write.

## Returns

A cancel function. Call it before the frame runs and `fn` is never called. After the frame it does nothing.

## Example

```ts
import { measure, mutate } from "march/motion";

// Move a tooltip next to its anchor without forcing a layout between reading and writing.
function placeTooltip(anchor: HTMLElement, tip: HTMLElement) {
  measure(() => {
    const a = anchor.getBoundingClientRect(); // read first...
    const t = tip.getBoundingClientRect();
    mutate(() => {                            // ...then write, in the same frame
      tip.style.transform = `translate(${a.left + (a.width - t.width) / 2}px, ${a.bottom + 8}px)`;
    });
  });
}
```

## Common mistakes

- Reading inside `mutate` (or in the middle of your own writes): the read forces a layout and you are back to
  thrashing. Reads go to `measure`.
- Expecting the result to be synchronous: `fn` runs on the next frame, not now. Use the values inside the callback.
- Forgetting to cancel when the element goes away: keep the returned function and call it in `onCleanup`.
