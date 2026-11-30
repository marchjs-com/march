`defineDriver(name, spec)` teaches the motion engine to animate a new kind of thing. The engine itself only knows how to
sample numbers over time; a **driver** is the small adapter that reads and writes the target: set CSS on an element, fill a
plain object, draw a canvas. Register a driver for your own target type (a Three.js object, a Web Audio param, an SVG
helper) and every engine feature works on it: easing, timelines, stagger, global speed, "pause all", reduced motion.

## When to use

- You have your own object type and want to animate its properties with `timeline().add(target, { prop: [from, to] })`:
  **defineDriver**.
- You build one specific kind of target yourself and can hand it its driver directly: put the driver under `[DRIVER]`.
- Plain objects, arrays, elements, canvas, WebGL, CSS variables: already built in; no driver needed.

## How it works

`defineDriver` creates `{ name, ...spec }`, adds it at the front of the custom list and returns it. When the engine plays
an effect it asks the custom drivers first, **the latest registration first**, then the built-in DOM and object drivers. The
first driver whose `supports(target)` returns true is used for that target.

The `spec` members:

- `supports(target)` (required): is this target yours?
- `apply(target, track)` (required): write one sampled value. `track.prop` is the property name, `track.out` holds the
  numbers (`track.scalar` is true for one number), `track.text()` formats a string value.
- `read(target, prop)`: the current value, used for an implicit start or end keyframe.
- `restore(target, prop)`: undo what was there before the animation (`fill: "none"`).
- `flush(target)`: called once per frame after all `apply` calls of that frame (draw the scene, upload uniforms).
- `native(target, frames, timing)`: start a paused WAAPI animation for the target, or return `null` to use the JavaScript path.
- `element(target)`: the DOM element whose visibility decides whether the target is worked on (nothing is sampled
  while it is off screen). Return `null` if the target has none.
- `begin(target, props)` / `end(target, props)`: animation of these properties starts or ends (for `will-change`-like hints).

## Example

```ts
import { defineDriver, timeline } from "march/motion";

class Light { intensity = 0; position = [0, 0, 0]; }

// Teach the engine about Light: numbers and arrays are written in place
defineDriver<Light>("light", {
  supports: (t) => t instanceof Light,
  apply(light, track) {
    if (track.scalar) (light as any)[track.prop] = track.out[0];
    else for (let i = 0; i < track.n; i++) (light as any)[track.prop][i] = track.out[i];
  },
  read: (light, prop) => (light as any)[prop],
});

const lamp = new Light();
// Everything the engine offers now works on a Light
timeline().add(lamp, { intensity: [0, 1], position: [[0, 0, 0], [0, 5, 0]] }, { duration: 600, easing: "spring" }).play();
```

## Common mistakes

- A `supports` that matches too much (`() => true`): it takes over every target, including elements.
- Allocating inside `apply`; it runs every frame for every property. Write into existing arrays.
- Forgetting `flush` for targets that must be redrawn after several fields change.
- Registering a driver on every component render; register once at module level.
