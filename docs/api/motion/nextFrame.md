`nextFrame(fn, phase?)` runs a function once, on the next frame of the motion engine's shared clock, in the phase you
choose. Use it as a frame-accurate `setTimeout(fn, 0)`: it waits until the browser is about to paint, so what you do
there lands in the very next picture, and it plays by the same rules as every animation (one loop, four ordered
phases).

## When to use

- Do something once "after this render", for example focus an element that was just inserted or start an animation
  after the layout settled: **nextFrame**.
- A DOM read: use the shortcut **measure** (`nextFrame(fn, "read")`). A DOM write: **mutate** (`"write"`).
- Something that should run on every frame until you stop it: **onFrame**.
- A delay of a number of milliseconds: plain `setTimeout`; `nextFrame` is about frames, not time.

## How it works

The engine keeps one queue per phase: `"read"`, `"update"` (default), `"write"` and `"render"`. Each frame it drains the
queues in that order. `nextFrame` wraps your function, pushes it into the queue of the chosen phase and wakes the clock
if it was asleep (the clock sleeps when nothing needs it and stops in background tabs, so your function runs when the
tab is next painted). It is called once with `(time, dt)`: the engine's clock time in ms and the time since the last
frame. Both are scaled by the global speed.

A function queued from an earlier phase of the running frame still runs in that frame; queued from the same or a later
phase it waits for the next frame. Errors thrown inside are logged with `console.error` and do not break the frame.
Queued functions run while motion is paused.

## Parameters

- `fn` - `(time, dt) => void`.
- `phase` - `"read"`, `"update"` (default), `"write"` or `"render"` (canvas / WebGL drawing).

## Returns

A cancel function; call it before the frame and `fn` is skipped.

## Example

```tsx
import { nextFrame } from "march/motion";

function SearchBox() {
  let $open = false;
  // an action: runs when the input is created, and the cancel function it returns runs when the input is removed
  const focusSoon = (el: HTMLInputElement) => nextFrame(() => el.focus(), "write");
  return <div>
    <button on:click={() => { $open = !$open; }}>Search</button>
    {/* the input is in the DOM and laid out by the next frame, so focus() works */}
    <If when={$open}><input use:focusSoon placeholder="Search" /></If>
  </div>;
}
```

## Common mistakes

- Using it for a delay in milliseconds: it fires on the next frame, which is about 16 ms away, not later.
- Putting a DOM write in the default `"update"` phase and a read after it in the same frame: pick `"read"` or `"write"`
  (or call `measure` / `mutate`) so reads stay before writes.
- Not cancelling after the owner is gone: keep the returned function and call it in `onCleanup`.
