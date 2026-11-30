`Playback` is the object you get back from every animation in March. Whether you call `animate(el, ...)` for one element or
build a `timeline()` of many steps, you receive a `Playback`: a remote control with play, pause, reverse, seek, finish and
cancel buttons, a clock position, a speed, a progress you can show in the UI, and a promise that settles when it ends. One
`Playback` can hold many animations (different elements, a canvas, a WebGL uniform) and keep them in step on one time line.

You almost never write `new Playback()` yourself. You receive it, keep it in a variable, and call its methods.

## When to use

- Control an animation after it started (pause on hover, reverse on close, scrub with a slider): hold the `Playback`.
- Run steps in order or overlapping, with labels: `timeline()` makes an empty `Playback`; `.add()` fills it.
- Wait for the end: `await playback`, or `.finished`.
- A single animation with no control needed: ignore the return value.

## How it works

A `Playback` has a position in milliseconds (`currentTime`), a `state` (`"idle"`, `"running"`, `"paused"` or `"finished"`),
and a list of items: single animations (an element with its keyframes, delay and easing) or other playbacks nested in
it, each at a start time. When it plays, it moves the position forward with the shared clock and applies every item at
that time. Animations the browser can run natively (opacity, transform, CSS variables...) are handed to the Web
Animations API and keep running smoothly even when the main thread is busy; the rest (canvas, WebGL, numbers, objects) is
sampled on the clock. Both share the playback's time, so they stay in step.

- `animate(...)` plays at once (`autoplay: false` to hold it). `timeline()` starts idle: call `play()` after adding steps.
- A playback nested in another one is controlled through the outermost playback: calling `play()` on the inner one plays
  the root.
- Global settings apply: `motion.config({ speed })` scales the rate, `pauseAll()` pauses it, and with reduced motion a
  new `play()` jumps straight to the end and settles (unless `essential: true`).
- `finished` settles when it finishes **or is cancelled**. After `play()` from the end, it starts again from 0 and has
  a new `finished` promise.

## Properties

- `state` - `"idle"`, `"running"`, `"paused"`, `"finished"`.
- `duration` - total length in ms (`Infinity` if something repeats forever).
- `currentTime` - the position in ms; assigning to it seeks.
- `playbackRate` - speed multiplier (1 normal, 2 double, negative plays backwards); assigning changes speed immediately.
- `finished` - a promise for the end. The object is also thenable, so `await animate(...)` works.
- `essential` - keep running with reduced motion (a progress bar, not decoration).
- `onUpdate(progress, time)` and `onComplete()` - callbacks you can assign.
- `labels`, `items`, `defaults`, `parent` - the structure; read-only for you.
- `animation` - the first native Web Animation, or `null`; for compatibility.

## Methods

- `play()` - start or resume. From the end it restarts; with a negative rate it starts at the end.
- `pause()` - stop at the current position.
- `reverse()` - flip the direction and play from where it is.
- `seek(timeOrLabel)` - jump to a time in ms or a named label, keeping the state (a finished or idle playback becomes
  paused). Applies values at once.
- `finish()` - jump to the end (or the start when the rate is negative) and settle. Not possible for endless animations.
- `cancel()` - stop and remove every effect, so the elements return to their own styles; resolves `finished`.
- `progress()` - reactive 0..1: read it in markup or an effect to draw a progress bar.
- `add(target, frames, options)` - add an animation at a position: `at` is ms, `"+=100"` / `"-=100"` after the previous end,
  `"<"` with the previous start, `">"` at its end, or a label name (`"intro+=100"`). Returns `this`, so calls chain.
- `label(name, at?)` - name a position. `call(fn, at?)` - run a function when the playhead passes a position, in either
  direction.

## Example

```tsx
import { timeline, stagger } from "march/motion";

function Onboarding() {
  let tl: ReturnType<typeof timeline> | undefined;
  // an action: it builds the timeline when the section is created
  const setup = (el: HTMLElement) => {
    tl = timeline({ root: el, defaults: { duration: 500, easing: "out" } })
      .add("h1", [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }])
      .label("cards")
      .add(".card", [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { at: "cards", stagger: stagger(80) })
      .call(() => console.log("cards in"), "cards+=300");
    tl.play();
    return () => tl?.cancel();
  };
  return <section use:setup>
    <h1>Welcome</h1>
    <div class="card">One</div><div class="card">Two</div><div class="card">Three</div>
    <button on:click={() => tl?.reverse()}>Play it backwards</button>
    <button on:click={() => tl?.seek(0).pause()}>Rewind</button>
  </section>;
}
```

## Common mistakes

- Forgetting `play()` on a `timeline()`: it starts paused. `animate()` plays by itself.
- Waiting on `finished` after `cancel()` and treating it as "completed": it resolves on cancel too. Check `state`, or use
  `onComplete`.
- Calling `finish()` on something that repeats forever: it does nothing. Give a finite `iterations`.
- Seeking while it is running and expecting it to stay paused: `seek` keeps the state; call `pause()` too.
- Creating a `Playback` with `new` and adding no steps: it has duration 0 and ends at once.
