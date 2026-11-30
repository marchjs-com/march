`DRIVER` is a unique symbol (`Symbol.for("m.motion.driver")`) used as a property key. An object that carries a driver under
this key tells the motion engine "animate me with this driver", without any registration. `canvas2d()`, `webgl()` and
`cssVars()` build their targets this way.

It is a building block for authors of new kinds of animation targets. In application code you will use the ready-made
targets and never touch the key.

## When to use

- You want to create a target object (a 3D object, a chart, an SVG helper) that you can hand straight to `timeline().add`
  and that always uses one specific driver: put the driver under `[DRIVER]` in the object.
- You want the engine to pick a driver for any object that matches a test: use **defineDriver**, which registers
  the driver globally instead.

## How it works

When the engine plays an effect it asks `driverFor(target)`, which decides in this order:

1. If the target is an object with a `[DRIVER]` property, that driver is used. Nothing else is asked.
2. Otherwise drivers registered with `defineDriver` are asked (`supports(target)`), the most recently registered first.
3. Otherwise the built-in DOM driver (for elements).
4. Otherwise the object driver (a plain object, array or typed array whose numbers are written in place).

A driver written for `[DRIVER]` still needs the interface of a `Driver` (`name`, `supports`, `apply` and the optional
members); the engine does not call its `supports` for an own-driver target.

## Example

```ts
import { DRIVER, timeline, type Driver } from "march/motion";

// A driver for a Web Audio gain node: the engine samples a track and calls apply()
const gainDriver: Driver<{ node: GainNode }> = {
  name: "gain",
  supports: () => false,   // never asked: targets carry the driver themselves
  apply: (t, track) => { t.node.gain.value = track.out[0]!; },
  read: (t) => t.node.gain.value,
};

export function volume(node: GainNode) {
  return { node, [DRIVER]: gainDriver };
}

// Fade the volume in over one second, under the global speed and pause
timeline().add(volume(audioGain), { gain: [0, 1] }, { duration: 1000 }).play();
```

## Common mistakes

- Using the string `"m.motion.driver"` instead of the symbol: the key is `Symbol.for(...)`; import `DRIVER`.
- Expecting `[DRIVER]` to work on DOM elements without wrapping: wrap the element in an object that carries the driver.
