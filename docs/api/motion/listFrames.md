`listFrames(preset, side, rtl)` returns the **two keyframes** of one of March's list entrance styles. The same table is
what `animateList()` and `staggerIn()` use for items that appear and disappear; `listFrames` gives you that table
directly so your own code (a custom list, a carousel, a `use:` action) can play the same motion with `animate()` or
`el.animate()`.

## When to use

- Playing a list-item entrance or exit yourself: `animate(el, listFrames("rise"), { duration: 400 })`.
- Keeping a custom component visually consistent with `animateList` lists.
- Automatic enter / exit / move for a whole container: `animateList(container)`. A staggered entrance for a set of
  elements: `staggerIn(elements)`. Those call this for you.

## How it works

Each preset is an entrance as two frames, from a hidden pose to rest. For `side: "out"` the same frames are reversed, so
leaving is arriving backwards.

| preset | in: from the first frame to `opacity: 1; transform: none` |
|---|---|
| `fade` | `opacity: 0` |
| `scale` | `opacity: 0`, `scale(.85)` |
| `rise` | `opacity: 0`, `translateY(16px)` |
| `slide` | `opacity: 0`, `translateX(-24px)` |
| `pop` | `opacity: 0`, `scale(.4)` |
| `flip` | `opacity: 0`, `perspective(600px) rotateX(-80deg)` |

`slide` follows the text direction: with `rtl` true it starts at `translateX(24px)`. An unknown preset name gives `fade`.
Only `slide` depends on `rtl`.

The frames carry no timing. `animateList` pairs `pop` with a `spring` easing, `flip` with `back`, the others with
`out` (or `expo` for staggered entrances); pick your own when you play them.

## Parameters

- `preset` (`"fade" | "scale" | "rise" | "slide" | "pop" | "flip"`): the style.
- `side` (`"in" | "out"`, default `"in"`): `"out"` returns the frames reversed.
- `rtl` (boolean, default false): mirrors `slide` for right-to-left layouts.

## Returns

`Keyframe[]`: two keyframes (a new array each time, safe to modify).

## Example

```tsx
import { animate, listFrames } from "march/motion";

function rowIn(el: HTMLElement) {
  // The same entrance animateList uses for "rise", with our own timing
  animate(el, listFrames("rise"), { duration: 450, easing: "expo", fill: "backwards" });
}

export function Notifications(props: { items: string[] }) {
  return (
    <ul>
      <For each={props.items}>{(text) => <li use:rowIn>{text()}</li>}</For>
    </ul>
  );
}
```

## Common mistakes

- Expecting `"out"` frames to also fade or shrink more than the entrance: they are exactly the reverse.
- Forgetting `rtl` for `slide` in right-to-left pages: it keeps entering from the left.
- Treating the result as a shared constant: it is a fresh array, but the objects inside are shared with the table for
  most presets, so do not mutate them.
