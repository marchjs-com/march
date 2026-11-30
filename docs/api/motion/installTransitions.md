`installTransitions()` registers the motion engine's versions of the **`transition:` directive** names: `fade`, `slide`,
`scale`, `blur` and `fly`. An element that carries `transition:fly` (inside `<If>`, `<For>` or a route) then animates in
when it is added and animates out before it is removed. The registered versions run through the animation engine, so
they follow global speed, "pause all" and reduced motion.

## When to use

- You use `transition:blur` or `transition:fly`: those two exist only after this call.
- You want the engine-backed `fade` / `slide` / `scale` (WAAPI, compositor) instead of the basic ones from core.
- Defining your own: `defineTransition(name, make)`; `installTransitions()` is only for the built-in five.
- Page-to-page animations of the router: `pageTransitions()`, a different system.

You can also `import "march/motion/install"`, which calls both `installTransitions()` and `installFlip()`.

## How it works

Each entry is registered with `defineTransition(name, make)`. `make(options)` returns the frames of the **in**
animation; the **out** animation is the same frames played in reverse, so leaving looks like arriving backwards. The
removed element stays in the DOM until its out animation finishes, then it is removed.

| name | in |
|---|---|
| `fade` | opacity 0 to 1 |
| `slide` | from a vertical offset of `y` px (default -8: starts 8 px above) with a fade |
| `scale` | grows from `start` (default 0.95) with a fade |
| `blur` | from `amount` px blur (default 8) to sharp, with a fade |
| `fly` | from `x`, `y` px (defaults 0 and 24) with a fade |

Timing: in takes 220 ms with `easeOutCubic` and an optional `delay`; out takes 160 ms with `easeInCubic` and no delay.
Pass options as the directive's value: `transition:fly={{ y: 40, duration: 400, easing: "spring" }}`. The shared options
are `duration`, `delay` (in only) and `easing`; the others (`x`, `y`, `amount`, `start`) belong to the shape.

## Returns

Nothing (`void`). Calling it again re-registers the same names (including any you replaced in the meantime).

## Example

```tsx
import { installTransitions } from "march/motion";
installTransitions(); // once at startup

export function Notice() {
  let $open = false;
  return (
    <div>
      <button on:click={() => $open = !$open}>Toggle notice</button>
      <If when={$open}>
        {/* Flies up 40 px while fading in, and does the reverse on the way out */}
        <p transition:fly={{ y: 40, duration: 350 }}>Saved</p>
      </If>
    </div>
  );
}
```

## Common mistakes

- Using `transition:blur` or `transition:fly` without installing: the name is unknown and nothing animates.
- Expecting a different out animation: it is always the reverse of the in frames; use `defineTransition` with
  your own frames for asymmetric motion.
- Putting `transition:` on an element that is not added or removed by control flow: it only plays on insertion and
  removal.
