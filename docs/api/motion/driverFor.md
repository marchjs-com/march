`driverFor(target)` answers one question for the motion engine: "how do I read and write this thing?" The engine that
runs `animate()` and `timeline()` knows nothing about the DOM, a canvas or a plain object. For every target it asks for
a **driver**, a small object with `apply`, `read`, `restore` and (optionally) `native` functions, and lets the driver
do the touching. `driverFor` is the lookup that picks that driver.

## When to use

- Almost never in app code: `animate(target, …)` calls it for you. Pass an element, a plain object, `cssVars(el, …)`,
  `canvas2d(…)` or `webgl(…)` and the right driver is found.
- You are writing a new kind of animatable target (a Three.js object, an audio parameter): register it with
  `defineDriver()`, then use `driverFor()` in a test to check that your target resolves to it.
- You are debugging "why did this animate on the JS path?": `driverFor(el).name` and `driverFor(el).native` tell you
  which driver took the target and whether it can start a native (WAAPI) animation.

## How it works

The first match wins, in this order:

1. The target's own driver: an object that carries one under the `DRIVER` key (the targets returned by `cssVars()`,
   `canvas2d()` and `webgl()` do).
2. Custom drivers added with `defineDriver()`, newest first. Each is asked `supports(target)`.
3. The built-in `dom` driver for elements (`nodeType === 1`): compositor properties run through WAAPI off the main
   thread, everything else is written through CSSOM.
4. The built-in `object` driver for everything else: numbers are written in place, arrays and typed arrays are filled
   without allocating.

The last step never fails, so `driverFor` always returns a driver, even for a value the object driver cannot sensibly
animate (for example a number). It does not cache anything and has no side effects.

## Parameters

- `target` (`unknown`): whatever you would pass as the first argument of `animate()`.

## Returns

A `Driver`: `{ name, supports, apply, flush?, read?, restore?, native?, element?, begin?, end? }`. `name` is `"dom"`,
`"cssVar"`, `"object"`, the name of a canvas / WebGL driver, or the name you gave `defineDriver()`.

## Example

```ts
import { defineDriver, driverFor, animate } from "march/motion";

// A custom target: a Web Audio gain node whose `gain.value` we want to tween
defineDriver<GainNode>("gain", {
  supports: (t) => typeof GainNode !== "undefined" && t instanceof GainNode,
  apply: (node, track) => { node.gain.value = track.out[0]!; },
  read: (node) => node.gain.value,
});

const ctx = new AudioContext();
const gain = ctx.createGain();
console.log(driverFor(gain).name);          // "gain"
console.log(driverFor(document.body).name); // "dom"
console.log(driverFor({ x: 0 }).name);      // "object"

animate(gain, { gain: [0, 1] }, { duration: 800 });
```

## Common mistakes

- Expecting `driverFor` to reject unknown targets: it falls back to the `object` driver instead of throwing.
- Registering a driver whose `supports` is too broad (`() => true`): later registrations win over everything,
  including the built-in DOM driver, so it would swallow every element.
- Writing app animations against drivers directly: use `animate()` / `timeline()`; the driver is an extension point.
