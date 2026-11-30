`defineMotion(extension)` extends the motion engine in one call: you register named keyframes, easings, presets and
motion "characters", and from then on you can use them by name everywhere (`animate(el, "dropIn")`, `easing: "snap"`,
`motion.config({ character: "calm" })`). It is how a theme, a design system or an app gives its animations a consistent
vocabulary instead of repeating numbers in every component.

## When to use

- A brand's own motion language: its keyframes, curves and timing presets, defined once in a module that loads at startup:
  **defineMotion**.
- Only a curve: **defineEasing**. Only a page change: **definePageTransition**. Only an enter or leave for `transition:`:
  **defineTransition**.
- A one-off animation on one element: **animate** with inline keyframes.

## How it works

`extension` is an object with four optional maps. Everything is registered immediately, in this order: easings, keyframes,
presets, characters. A name that already exists is replaced.

- `easings`: `{ name: EaseInput }`: a CSS easing string, a function `(t) => number`, or an `Ease` (see `defineEasing`).
- `keyframes`: `{ name: frames }` or `{ name: { frames, defaults } }`, where `frames` is a keyframe array or property-indexed object
  and `defaults` is a timing (`duration`, `easing`...) used when the keyframes are played by name without options.
- `presets`: `{ name: { use: "keyframesName", ...timing } }`: existing keyframes with other timing, for example a faster
  `"modalIn"` that reuses `"zoomIn"` with a spring.
- `characters`: `{ name: { durationScale?, easing? } }`. A character scales every default duration and can change the default easing.
  The engine has `"calm"` (1.35x, `"in-out"`) and `"lively"` (0.85x, `"spring-snappy"`); yours become valid for
  `motion.config({ character: "name" })`, which is how themes pick their feel.

The names are global to the page. Call `defineMotion` once, at startup, before components play them.

## Example

```ts
import { animate, defineMotion, motion } from "march/motion";

defineMotion({
  easings: { snap: "cubic-bezier(.2, .9, .3, 1)" },
  keyframes: {
    dropIn: { frames: [{ opacity: 0, transform: "translateY(-16px)" }, { opacity: 1, transform: "none" }],
              defaults: { duration: 280, easing: "snap" } },
  },
  presets: { toastIn: { use: "dropIn", duration: 200, easing: "spring" } },
  characters: { brand: { durationScale: 0.9, easing: "snap" } },
});

// Use by name, with the defaults of the keyframes
animate(toastEl, "dropIn");
// Same keyframes, the preset's timing
animate(toastEl, "toastIn");
// Make the whole app use the brand character
motion.config({ character: "brand" });
```

## Common mistakes

- Playing a name before `defineMotion` ran: it is unknown then; load the module at startup.
