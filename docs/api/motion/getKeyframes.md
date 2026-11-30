`getKeyframes(name)` looks up a **named keyframe definition** in the motion engine's registry and returns what is
needed to play it: its frames and its default timing. Names come from `keyframes()`, `preset()` and
`installPresets()`. It is how `animate(el, "fadeUp")` finds "fadeUp".

## When to use

- You need the actual frames or timing behind a name, for a tool or an editor: show the frames of "shake", copy a preset
  as a starting point for your own.
- Checking whether a name exists before using it: it returns `null` when it does not (`animate(el, "unknown")` would
  throw).
- Just playing an animation: pass the name to `animate()`, which calls this for you. Listing all names: `keyframeNames()`.

## How it works

The registry holds two kinds of entries: keyframes with their own `frames`, and presets, which point to other keyframes
with different timing (`preset("modalIn", "zoomIn", { duration: 180 })`). `getKeyframes` resolves both:

- For keyframes it returns the stored definition.
- For a preset it follows the chain to the base keyframes and returns `{ name, frames, defaults }` where `defaults` is
  the base timing with the preset's own timing laid over it.
- It returns `null` when the name, or the keyframes a preset points to, is not registered.

Presets from the built-in set (`fadeIn`, `fadeUp`, `pop`, …) exist only after `installPresets()` ran.

## Parameters

- `name` (`string`): a registered keyframes or preset name.

## Returns

`{ name, frames, defaults } | null`. `frames` is the keyframes object or array you registered; `defaults` is a `Timing`
(`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`, `endDelay`; all optional).

## Example

```ts
import { installPresets, keyframes, preset, getKeyframes, animate } from "march/motion";

installPresets();
keyframes("slideDown", { transform: ["translateY(-100%)", "none"] }, { duration: 240, easing: "out" });
preset("drawerOpen", "slideDown", { duration: 400, easing: "spring" });

console.log(getKeyframes("drawerOpen")?.defaults); // { duration: 400, easing: "spring" }
console.log(getKeyframes("fadeUp")?.frames);       // { opacity: [0, 1], transform: [...] }
console.log(getKeyframes("nope"));                 // null

animate(document.querySelector(".drawer")!, "drawerOpen");
```

## Common mistakes

- Calling it before `installPresets()` and being surprised by `null` for built-in names.
- Mutating the returned `frames`: it is the registered object itself, so every later play sees the change.
- Expecting it to accept a keyframes object: it only looks up by name.
