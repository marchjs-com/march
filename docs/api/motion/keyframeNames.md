`keyframeNames()` returns the names of every **named animation** currently registered with the motion engine: the ones
you made with `keyframes()`, the aliases made with `preset()`, and the built-ins once `installPresets()` has run. It is
the list behind pickers, documentation pages and animation playgrounds.

## When to use

- Filling a dropdown or a gallery with the animations that are available right now.
- Checking in a test that a module registered the names it promised.
- Exporting a subset to CSS: pass names from this list (or your own selection) to `keyframesCss({ names })`.
- Looking up one animation: `getKeyframes(name)`. Playing one: `animate(el, name)`.

## How it works

The engine keeps one registry of names. `keyframeNames()` returns its keys as a new array in registration order, and it
is read at call time, so names registered later are not in an array you already hold. Both kinds of entry appear: real
keyframes and presets that reuse other keyframes with different timing. Easing names are a different registry
(`easingNames()`).

## Returns

`string[]`: all registered keyframe and preset names, in the order they were registered.

## Example

```tsx
import { installPresets, keyframes, keyframeNames, animate } from "march/motion";

installPresets();
keyframes("wiggle", { transform: ["rotate(-3deg)", "rotate(3deg)"] }, { duration: 120, iterations: 6, direction: "alternate" });

export function AnimationPicker() {
  let box: HTMLElement;
  return (
    <div>
      {/* One button per registered animation, "wiggle" included */}
      <For each={keyframeNames()}>
        {(name) => <button on:click={() => animate(box, name())}>{name()}</button>}
      </For>
      <div bind:this={box} class="demo-box">Preview</div>
    </div>
  );
}
```

## Common mistakes

- Calling it before `installPresets()` and wondering where `fadeUp` is: the built-ins are not registered until you
  install them.
- Caching the array at startup: animations registered later (by a lazy module) will be missing.
- Mixing it up with `easingNames()`: that lists easing curves, not animations.
