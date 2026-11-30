`COMPOSITOR` is a `Set` of CSS property names that the browser can animate on the compositor thread, without redoing
layout or paint: `transform`, `opacity`, `translate`, `scale`, `rotate`, `filter` and `backdrop-filter` (also written
`backdropFilter`). The motion engine uses it for two things, and it is exported so you can read it or extend it.

It is an internal building block of the engine. In application code you do not need it: just prefer these properties
when you animate.

## Why it matters

Animations of compositor properties run smoothly even when the main thread is busy (parsing, a long script, a heavy
render), because the browser's compositor draws every frame by itself. Animating `width`, `height`, `top`, `left`,
`margin` or a colour forces layout or paint each frame on the main thread and is more likely to stutter.

## How the engine uses it

- **Warning**: when `animate` plays a DOM property that is not in the set, the engine prints one development-only
  warning per property (`motion: "width" is not compositor-only; prefer transform / opacity / filter`). Custom
  properties (`--x`) are exempt.
- **`will-change` hints**: while an animation of a property in the set runs, the engine adds it to the element's
  `will-change` and removes it when the last animation of that property ends. Properties outside the set never get a
  hint.

Names are compared in kebab-case (`backdrop-filter`), but both spellings are listed.

## Example

```ts
import { COMPOSITOR } from "march/motion";

// Check before animating a property you receive from outside
function isSmooth(prop: string) {
  return COMPOSITOR.has(prop);
}

isSmooth("transform"); // true
isSmooth("height");    // false: prefer transform: scaleY(...) when you can

// A project that animates `clip-path` on purpose can silence the hint and get will-change for it
COMPOSITOR.add("clip-path");
```

## Common mistakes

- Adding a property to the set and expecting it to become compositor-friendly: the set only decides the warning and the
  `will-change` hint; it does not change how the browser paints.
- Writing the warning off for long lists: a hundred rows animating `height` is the case the warning is for.
