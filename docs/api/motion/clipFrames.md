`clipFrames(options)` returns the two keyframes of a clip-path reveal: `[{ clipPath: hidden }, { clipPath: shown }]`, or
the reverse with `hide: true`. It is the keyframe builder shared by `clipReveal` and the page transitions. Use it when
you want the reveal inside an animation you control yourself: with `animate`, in a timeline step, with
`defineMotion({ keyframes })` or by copying the strings into CSS.

## When to use

- Play a reveal on one element and be done: **clipReveal** (it calls this function and `animate` for you).
- Combine the reveal with other properties in the same animation, or reuse it in a timeline: **clipFrames**, then merge
  extra properties into the two frames.
- Only a value at a given progress: **clipAt**.

## How it works

It calls `clipAt(0, options)` and `clipAt(1, options)` and wraps them in two keyframes. The returned shape strings have
the same structure at both ends, so the browser interpolates them natively on the main thread (clip-path is not a
compositor-only property, which is why short reveals on big elements are best).

- Without `hide`: the first frame is hidden, the last is shown (a reveal).
- With `hide: true`: shown first, then hidden.
- It does not read the element's text direction. Pass `rtl: true` for `"wipe"` shapes in right-to-left layouts.

## Parameters and returns

`options` is a `ClipOptions` object (`shape`, `origin`, `from`, `count`, `vertical`, `radius`, `rtl`; see `clipAt`)
plus `hide`. Returns `Keyframe[]`.

## Example

```ts
import { animate, clipFrames } from "march/motion";

// A reveal that also fades in: add opacity to the two frames
const [from, to] = clipFrames({ shape: "diamond", origin: { x: 50, y: 40 } });
animate(hero, [{ ...from, opacity: 0 }, { ...to, opacity: 1 }], {
  duration: 800,
  easing: "out",
  fill: "backwards",
});
```

## Common mistakes

- Forgetting `fill: "backwards"` (or `"both"`) when you delay the animation: during the delay the element is visible,
  not hidden.
- Using `hide: true` without `fill: "forwards"`: when the animation ends the clip is gone and the element is shown
  again.
- Passing the result to a different shape later: keep both ends from the same call.
