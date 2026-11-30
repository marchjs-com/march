`installFlip()` switches on the `animate` prop of `<For>`. Without it, a keyed list that reorders jumps instantly. With
it, the rows glide to their new places and new rows fade in. It is a one-line opt-in so that apps that never animate
lists do not ship the motion code.

## When to use

- You use `<For each={…} key="…" animate>` somewhere in your app: call `installFlip()` once at startup, or simply
  `import "march/motion/install"`, which also runs `installTransitions()`.
- You want FLIP on your own DOM changes without `<For>`: call `flip(elements, mutate)` directly; no install is needed.

## How it works

`<For>` (in the core DOM layer) has a hook for "animate this change", empty by default so the core stays small.
`installFlip()` fills it with `flip` from this module. From then on, when a `<For animate>` updates, it hands the
rows' elements and the update to `flip`, which measures them before and after and animates the difference with a
`transform` (see `flip()` for the details and timing). Calling `installFlip()` again is harmless; the hook is simply
set again. There is no way to read back or remove the hook through this function.

## Returns

Nothing (`void`).

## Example

```tsx
// main.tsx: once, before the app renders
import { installFlip } from "march/motion";
installFlip();

// anywhere: rows now glide when the list is reordered
export function Todos() {
  let $todos = [{ id: 1, text: "Write docs" }, { id: 2, text: "Ship" }];
  const reverse = () => { $todos = [...$todos].reverse(); };
  return (
    <div>
      <button on:click={reverse}>Reverse</button>
      <For each={$todos} key="id" animate>
        {(todo) => <p>{todo().text}</p>}
      </For>
    </div>
  );
}
```

## Common mistakes

- Adding `animate` to `<For>` and seeing no motion: `installFlip()` (or `march/motion/install`) was never run.
- Using `animate` on a `<For>` without `key`: with no stable identity the rows are re-created, so there is nothing to
  glide.
- Expecting removed rows to animate out: only moves and entering rows are animated.
