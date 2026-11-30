`setFlipHook(fn)` plugs in the function that `<For animate>` uses to animate rows when a list is reordered or rows are added (moves and enters; removed rows leave at once). `<For>` itself contains no animation code, so apps that never animate lists do not download any. You almost
never call `setFlipHook` yourself: `installFlip()` (or `import "march/motion/install"`) calls it with the ready-made FLIP
animation. It is public for people who want a different animation engine.

## When to use

- You want `<For animate>` to use your own animation instead of the one from `march/motion`.
- Turning list animation off again: `setFlipHook(null)`.
- To enable the standard animation: `import "march/motion/install"` or `installFlip()`.

## How it works

FLIP means First, Last, Invert, Play: measure rows where they are, let the DOM change, measure again, then animate each
row from the old place to the new. `<For>` calls the installed hook only when the `animate` prop is set. It passes:

1. `elements`: the top-level DOM elements of the rows in the **new** order.
2. `mutate`: a function that performs the actual DOM move. **The hook must call it** (exactly once); otherwise the list on
   screen does not change. Measure before calling it, animate after.
3. `opts`: the value of the `animate` prop (`true` or an options object).

If no hook is installed, `animate` has no effect and the rows are simply moved. `animate` also turns off the fast
list paths used for appending and swapping, since the hook needs the rows' elements.

The hook is a single global. Setting it again replaces the previous one; `null` removes it.

## Parameters

- `fn` (`(elements: Element[], mutate: () => void, opts: unknown) => void | null`): the hook, or `null` to remove it.

## Returns

Nothing (`void`).

## Example

```tsx
import { setFlipHook, For } from "march";

// a minimal hook: apply the change, then fade the rows in
setFlipHook((elements, mutate, opts) => {
  mutate();   // required: performs the move
  for (const el of elements) {
    el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });
  }
});

function Playlist(props: { songs: { id: number; title: string }[] }) {
  return <ul>
    <For each={props.songs} key="id" animate>
      {(song) => <li>{song().title}</li>}
    </For>
  </ul>;
}
```

## Common mistakes

- Not calling `mutate()`: the list freezes on screen.
- Calling `mutate()` twice: rows are moved twice (harmless but wasteful).
- Setting the hook after the list rendered and expecting the earlier updates to be animated: it applies from the next change.
- Using it without `key` on `<For>`: the rows have no stable identity, so they cannot move meaningfully.
