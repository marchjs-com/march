`timeline()` creates a choreography: an empty container (a `Playback`) to which you add several animations, each placed at
a moment in time, and then you control them all as one: play, pause, reverse, seek, change the speed, wait for the end.
Use it when one animation is not enough: a title that fades in, then three cards that slide up one after another, then a
button that pulses, in a fixed order that you can replay or scrub.

## When to use

- Several animations that must be ordered or overlapped precisely (a hero intro, an onboarding sequence, a loading
  animation): `timeline()`.
- One element, one set of keyframes: `animate(target, frames, options)` is shorter. It returns the same kind of object.
- Sequences driven by the scroll position rather than the clock: `scrollTimeline(timeline, ...)` accepts a ready
  timeline and binds it to scrolling.
- The same effect for many items with a small delay between them: a `stagger` option on one `animate()` call is enough.

## How it works

`timeline(options)` returns a paused `Playback`. Its `defaults` (and the other options) are applied to every animation you
add. Then you chain `add(target, frames, stepOptions)`:

- `target` is an element, a selector, a list of elements, an object, a canvas / WebGL target (`canvas2d`, `webgl`), a CSS
  variable owner, or another `Playback` (nested timelines).
- `frames` is an array of keyframes, property-indexed keyframes (`{ opacity: [0, 1] }`), or the name of registered
  keyframes (`"fadeIn"`).
- `at` positions the step. A number is milliseconds from the start. `">"` (default) starts when the last one ends,
  `"<"` starts together with the previous step, `"+=100"` / `"-=100"` is a gap or overlap after the previous end,
  `"<+=50"` is 50 ms after the previous start, a label name starts at that label, and `"intro+=200"` offsets from it.

`label(name, at?)` names a position; `call(fn, at?)` runs a function when playback passes that moment (forward or back).
A step can use `stagger` to offset several targets.

Native and JavaScript animations in the same timeline share one clock, so a DOM card, a canvas and a WebGL uniform
stay in step. Global speed, "pause all" and reduced motion apply (with reduced motion, steps jump to their end state
unless `essential: true`).

The timeline does nothing until you start it: `play()`. Controls: `pause()`, `reverse()`, `seek(msOrLabel)`, `finish()`
and `cancel()`; the properties `currentTime`, `playbackRate`, `duration` (the end of the last step), `state`,
`progress()` (a reactive signal, 0..1) and `finished` (a promise; the playback is also directly awaitable). `onUpdate`
and `onComplete` can be set. `timeline({ autoplay: true })` starts it at once.

## Parameters

`timeline(options?)` takes the animation options (`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`,
`stagger`, `essential`, `onUpdate`, `onComplete`, ...) and an optional `defaults` object with options for every step.
Options passed to `add()` win over the defaults.

## Returns

The `Playback`. `add`, `label`, `call`, `play`, `pause`, `reverse`, `seek`, `finish` and `cancel` return it so calls chain.

## Example

```ts
import { timeline } from "march/motion";

const intro = timeline({ defaults: { duration: 500, easing: "out", fill: "both" } })
  .add(".hero-title", [{ opacity: 0, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }])
  // Three cards one after another, each starting 80 ms after the previous one.
  .add(".card", [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { at: "<+=200", stagger: 80 })
  .label("cta", "+=100")
  .add(".cta", { transform: ["scale(1)", "scale(1.08)", "scale(1)"] }, { at: "cta", duration: 400 });

intro.play();
await intro.finished;
intro.reverse(); // plays the whole sequence backwards (calling it again flips the direction)
```

## Common mistakes

- Forgetting `play()`: a timeline is paused until started (unless `autoplay: true`).
- Adding steps after a long time and expecting them to start now: positions are relative to the timeline, not to the clock.
- Reading `duration` of a timeline with an `iterations: Infinity` step: it is `Infinity`.
- Creating a timeline per frame or per scroll event: build it once and `seek` it.
