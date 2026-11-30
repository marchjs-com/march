An `Effect` is the smallest unit the motion engine plays: **one target animated by one set of keyframe tracks with one
timing**. When you call `animate([card1, card2], { opacity: [0, 1] }, { stagger: 60 })`, the engine builds one `Effect`
per card and puts both inside a `Playback`. The `Playback` is what you get back and control (`pause()`, `seek()`,
`finished`); the `Effect`s are its parts.

## When to use

- In app code: almost never. Use `animate()` for one animation and `timeline()` for a sequence; both create Effects
  for you.
- Inspecting an animation: `playback.items` holds `{ at, node }` entries, and each non-nested `node` is an `Effect`
  whose `duration`, `delay`, `ease` and `useNative` tell you what will actually run.
- Writing a custom driver or a debugging panel that needs to know which properties an animation touches (`props`) or
  whether it runs on the compositor (`useNative`).

## How it works

The constructor `new Effect(target, frames, timing, forceJs)` does the decisions once:

- `driverFor(target)` picks the driver (DOM, CSS variables, object, canvas, WebGL, or your own).
- `frames` are normalized into tracks (`raw`) and the property names are collected in `props`.
- Timing is resolved: `ease` from `timing.easing` (or the engine default), `duration` from `timing.duration`, else the
  easing's natural duration (springs), else the engine default; `delay` and `endDelay` default to 0, `iterations` to 1,
  `direction` to `"normal"` and `fill` to `"both"`.
- The path is chosen: **native** (`useNative` is true) when the driver can start a WAAPI animation, the easing has a
  CSS form and the values can be written as native keyframes; otherwise the **JS path**, sampled on the shared clock.
  `forceJs` (the `js: true` option) forces the JS path.

At play time the owning `Playback` calls `ensureNative()` to create the paused browser animation, or `sample(t)` every
frame on the JS path. `progressAt(t)` is the pure part: given a local time it applies delay, iterations, direction and
fill and returns the eased progress, or `null` when the effect has no effect at that moment (before the delay with no
backwards fill, after the end with no forwards fill). `end` is `delay + duration × iterations + endDelay`, `Infinity`
for endless effects. `restore()` puts the animated properties back, and `dispose()` cancels the native animation and
stops visibility watching. Endless native effects pause while their element is off screen.

## Properties

`target`, `driver`, `raw`, `props`, `delay`, `duration`, `iterations`, `endDelay`, `direction`, `fill` and `ease` are
read-only and describe the effect. `start` is its absolute start inside the root playback (set when the root collects
its effects), `useNative` says which path it takes, `native` and `tracks` hold the browser animation or the compiled
JS tracks once created, and `liveRoot` is the running root playback.

## Example

```ts
import { animate, Effect } from "march/motion";

const play = animate(document.querySelectorAll(".card"), { opacity: [0, 1], transform: ["scale(.9)", "none"] }, {
  duration: 300,
  stagger: 60,
});

// Each item of a playback is an Effect (or a nested Playback)
for (const { at, node } of play.items) {
  if (node instanceof Effect) {
    console.log(node.props, node.useNative ? "native" : "JS", `ends at ${at + node.end} ms`);
  }
}
```

## Common mistakes

- Constructing an `Effect` yourself and expecting it to play: it does nothing until a `Playback` owns it. Use
  `animate()`.
- Reading `native` before the playback started: it is `null` until `ensureNative()` ran.
- Assuming `useNative` never changes: if the driver refuses at `ensureNative()`, the effect falls back to the JS path
  and `useNative` becomes false.
