`animateEl(el, frames, options)` starts a plain browser animation (`el.animate(...)`) but registers it with the March
motion engine, so it follows the global speed, "pause all" and reduced-motion settings like every other animation. It
returns the browser's own `Animation` object (or `null` when the browser has no Web Animations API), not March's
`Playback`.

It is a low-level building block for component code that needs the raw `Animation`, for example to read `currentTime`,
to set `playbackRate` itself, or to wire it to an existing API (a marquee, a small pop).

## When to use

In application code use **animate**: it returns a `Playback` with `finished`, `seek`, `reverse`, staggering, named
easings (`"spring"`, `"expo"`...) and a fallback where WAAPI cannot run the effect. Reach for `animateEl` only when you
must hand a real `Animation` to something that expects one and you accept the limits below.

## How it works

- The options are the browser's `KeyframeAnimationOptions`: `duration`, `easing` as a CSS string only (`"ease-out"`,
  `"cubic-bezier(...)"`, `"linear(...)"`), `fill`, `iterations`, `delay`. March easing names and the global default
  duration are **not** applied here.
- The animation starts immediately. The engine tracks it until it finishes or is cancelled. While motion is paused
  ("pause all") it is paused and resumed afterwards; the global speed changes its playback rate.
- Where `el.animate` does not exist (a test DOM, an old browser) the function returns `null`: check for it.

## Parameters and returns

- `el`: the `Element` to animate.
- `frames`: `Keyframe[]` or a `PropertyIndexedKeyframes` object.
- `opts`: `KeyframeAnimationOptions`.
- Returns `Animation | null`.

## Example

```ts
import { animateEl } from "march/motion";

// A subtle pulse on a badge, controlled by the global motion settings
export function pulse(badge: HTMLElement) {
  const a = animateEl(
    badge,
    [{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }],
    { duration: 600, easing: "ease-in-out", iterations: 3 },
  );
  // null means no Web Animations API: nothing to wait for
  return a ? a.finished : Promise.resolve();
}
```

## Common mistakes

- Passing a March easing name such as `"spring"` or `"out"` as `easing`: the browser does not know it. Use `animate`.
- Assuming a `Playback`: there is no `seek(ms)` shortcut or `reverse()` chain here; you have the standard `Animation`.
- Ignoring the `null` case.
