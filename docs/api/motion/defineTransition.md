`defineTransition(name, make)` creates a new enter-and-leave effect for the `transition:` directive, for example
`<div transition:pop />`. The directive plays your effect when an element is added to the DOM (for instance by `<If>`) and the
same effect in reverse when it is removed. The element stays in the DOM until the leave animation ends.

## When to use

- A custom entrance and exit for elements that appear and disappear: **defineTransition**.
- The built-in names (`fade`, `slide`, `scale`, `blur`, `fly`): already available after `import "march/motion/install"` or
  `installTransitions()`.
- A page change handled by the router: **definePageTransition**.
- An effect on an element you already hold: **animate**.

## How it works

`make(options)` is called with the options of the directive and returns the frames of the **entrance**: an array of keyframes
(`[hidden, shown]`) or a property-indexed object. The engine plays them forward for "in" and **reversed** for "out", so you describe
only one direction.

- Options come from the template: `<div transition:pop={{ duration: 300, easing: "spring" }} />`. `duration`, `delay`, `easing`
  are used for timing; the rest (`x`, `y`, `amount`, `start`, or anything you read yourself) is yours.
- Default timing: 220 ms in, 160 ms out; easing `"easeOutCubic"` in and `"easeInCubic"` out. `delay` applies to entrances only.
- It runs as an engine animation: global speed, "pause all" and reduced motion apply.
- The name is registered when you call `defineTransition`. Call it once at startup, before the template that uses it renders.

## Parameters

- `name` (string): used as `transition:name`.
- `make(o)`: returns `Keyframe[]` or `PropertyIndexedKeyframes` for the options `o` (`TransitionOptions`: `duration`, `delay`,
  `easing`, `x`, `y`, `amount`, `start`).

## Example

```tsx
import { defineTransition } from "march/motion";

// An entrance that pops from small and slightly rotated; the exit is its reverse
defineTransition("pop", (o) => [
  { opacity: 0, transform: `scale(${o.start ?? 0.5}) rotate(-6deg)` },
  { opacity: 1, transform: "none" },
]);

function Menu() {
  let $open = false;
  return (
    <div>
      <button on:click={() => ($open = !$open)}>Menu</button>
      <If when={$open}>
        <ul transition:pop={{ duration: 260, easing: "spring", start: 0.6 }}>
          <li>Profile</li>
          <li>Sign out</li>
        </ul>
      </If>
    </div>
  );
}
```

## Common mistakes

- Returning both directions: only the entrance is described; the exit is the reverse automatically.
- Using layout properties in the frames: stick to `opacity`, `transform`, `filter`.
