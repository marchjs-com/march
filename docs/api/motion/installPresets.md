`installPresets()` registers March's **ready-made animations** by name, so you can play them with
`animate(el, "fadeUp")`, use them in timelines and export them as CSS. Nothing is registered until you call it, so an
app that does not use them ships no preset code.

## When to use

- You want common effects without writing keyframes: fade, slide, zoom, pop, shake, pulse, spin, float.
- You want to put those names into `keyframesCss()` for CSS-only use (`class="m-anim-fadeUp"`).
- Your own animations: register them with `keyframes(name, frames, timing)`; you can mix them with the built-ins.

## How it works

For each entry of the built-in `PRESETS` table, `installPresets()` calls `keyframes(name, frames, defaults)`. All of
them use only `transform`, `opacity` and `filter`, so they run on the compositor. It returns an object that maps each
name to its definition, which `animate()` also accepts directly (`animate(el, presets.pop)`). Calling it twice
re-registers the same definitions.

Built-ins, with their default duration and easing:

- Entrances: `fadeIn` (220 ms), `fadeUp` / `fadeDown` (320 ms, `expo`), `slideInStart` / `slideInEnd` (360 ms; ±32 px from the
  inline start and end: a right-to-left element plays the mirror), `zoomIn` (260 ms, `back`), `blurIn` (420 ms),
  `flipIn` (520 ms, `spring`), `bounceIn` (900 ms, `bounce`), `pop` (`spring-wobbly`, uses the spring's own duration).
- Exits: `fadeOut` (180 ms), `zoomOut` (200 ms).
- Attention: `shake` (480 ms), `wobble` (700 ms).
- Loops: `pulse`, `heartbeat`, `spin`, `float` (`iterations: Infinity`; `float` alternates).

Any default can be overridden per call: `animate(el, "fadeUp", { duration: 600 })`.

## Returns

`Record<PresetName, KeyframesDef>`: every preset's definition, keyed by name.

## Example

```tsx
import { installPresets, animate } from "march/motion";

installPresets(); // once at startup

function enter(el: Element) {
  // Plays "fadeUp" with its default timing, slightly slower
  animate(el, "fadeUp", { duration: 500 });
}

export function Card() {
  return <article use:enter>Hello</article>;
}
```

## Common mistakes

- Calling `animate(el, "fadeUp")` before `installPresets()`: it throws `motion: unknown keyframes "fadeUp"`.
- Expecting loops (`pulse`, `spin`) to stop on their own: they are endless; cancel the returned playback.
- Expecting `slideInStart` to be a fixed left slide: it enters from the inline start, so in RTL it comes from the right.
  For a physical direction use `listFrames("slide")` or your own frames.
