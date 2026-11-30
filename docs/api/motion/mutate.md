`mutate(fn)` queues a function that changes the page (set styles, classes, attributes, move nodes) and runs it once, in
the write phase of the next animation frame. The motion engine's single clock runs each frame as read, update, write,
render. By collecting all DOM writes into the write phase, after every `measure` of that frame has finished reading,
you avoid layout thrashing: the browser lays the page out once, not once per read-after-write.

## When to use

- You computed something and now have to apply it to the DOM, especially right after a `measure`: **mutate**.
- Writes that repeat every frame (a custom animation loop): **onFrame** with `{ phase: "write" }`.
- Reads of sizes and positions: **measure**.
- A one-off job that is neither a pure read nor a pure write, or one that needs the frame's `time`: **nextFrame**.
- Animating a value over time with no hand-written loop: **animate**; the engine already writes in this phase.

## How it works

`mutate(fn)` is `nextFrame(fn, "write")`. The callback joins the write queue and wakes the clock if it was asleep. On
the frame it runs once, after every read of that frame and after every update-phase callback, then it is dropped. If
the callback throws, the error goes to `console.error` and the rest of the frame still runs. Queued callbacks run even
while motion is paused (pausing freezes animation time only).

Calling `mutate` from inside a `measure` callback runs it in the same frame (the write phase comes after the read
phase). Calling it from inside another `mutate` callback is too late for this frame's write phase, so it runs in the
next frame.

## Parameters

- `fn` - `() => void`, the write to run.

## Returns

A cancel function. Call it before the frame runs and `fn` never runs; afterwards it does nothing.

## Example

```ts
import { measure, mutate } from "march/motion";

// Give every card in a row the height of the tallest one.
function equalize(cards: HTMLElement[]) {
  measure(() => {
    const tallest = Math.max(...cards.map((c) => c.offsetHeight)); // all reads first
    mutate(() => {
      for (const c of cards) c.style.minHeight = `${tallest}px`;   // then all writes
    });
  });
}
```

## Common mistakes

- Writing and reading in a loop (`el.style.width = ...; el.offsetWidth`) instead of splitting them into `measure` and
  `mutate`: each read after a write forces a fresh layout.
- Expecting the change to be visible on the next line of code: it is applied on the next frame.
- Animating with `mutate` in a repeating timer: use `animate` or `onFrame`, which also honour the global speed, "pause
  all" and reduced motion.
