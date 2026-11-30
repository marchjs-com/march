`flip(elements, mutate, options)` animates elements to their new positions after a DOM change. This is the FLIP
technique (First, Last, Invert, Play): the browser would teleport a reordered list item to its new place, so `flip`
measures where each element is **before** your change, lets you change the DOM, measures where it is **after**, jumps
it back to the old spot with a `transform`, and animates the transform to `none`. The result is a smooth glide, and only
`transform` is animated, so it stays cheap.

You rarely call it yourself: `<For each={…} key="id" animate>` calls it for you once `installFlip()` has run.

## When to use

- A keyed list that reorders, filters or grows: use `<For … animate>` (it calls `flip`).
- A DOM change that is not a `<For>`: moving a node between containers, toggling a layout class, sorting rows you render
  yourself. Wrap the change: `flip(rows, () => reorder())`.
- Shared-element or whole-page transitions: those are different tools (`viewTransition`, page transitions).

## How it works

1. For every element that `flip` has **seen before**, it records `getBoundingClientRect()`.
2. It calls `mutate()`. This is where you change the DOM.
3. Elements it knew about: it measures again, and if they moved it plays `translate(dx, dy)` to `none` (default 260 ms,
   `easeOutCubic`). Elements that did not move are left alone.
4. Elements it had not seen (new rows): it remembers them and, unless `enter: false`, fades and scales them in
   (opacity 0 to 1, `scale(.97)` to none, default 200 ms).

Reduced motion: `mutate()` runs and elements are remembered, nothing animates. Elements that were removed by `mutate()`
are not animated: they disappear at once.

Because an element must be seen once before it can glide, the **first** call with a set of elements only registers
them (and plays the enter animation for them); gliding starts from the second call.

## Parameters

- `elements` (`Element[]`): the elements to track; pass the ones that exist after the change (new ones included).
- `mutate` (`() => void`): performs the DOM change. Called exactly once, synchronously.
- `options` (optional): `duration` (ms, default 260 for moves and 200 for enter), `easing` (default `"easeOutCubic"`),
  `enter` (false to skip the enter animation). Anything that is not an object is ignored.

## Returns

Nothing (`void`).

## Example

```tsx
import "march/motion/install"; // registers installFlip(): <For animate> now glides

export function Leaderboard() {
  let $players = [{ id: 1, name: "Ada", score: 30 }, { id: 2, name: "Linus", score: 25 }];
  const bump = () => { $players = [...$players].map((p) => (p.id === 2 ? { ...p, score: p.score + 10 } : p)).sort((a, b) => b.score - a.score); };
  return (
    <section>
      <button on:click={bump}>Linus scores</button>
      {/* Rows slide to their new rank; `animate` accepts the options of flip() */}
      <For each={$players} key="id" animate={{ duration: 400 }}>
        {(p) => <li>{p().name}: {p().score}</li>}
      </For>
    </section>
  );
}
```

## Common mistakes

- Calling `flip` without keyed elements: if the DOM nodes are re-created, there is nothing to measure from. Keep the
  same nodes (use `key`).
- Expecting leave animations: `flip` animates moves and enters only.
- Forgetting `installFlip()` (or `import "march/motion/install"`): `<For animate>` then does nothing.
