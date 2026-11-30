`heartPop(el, on)` gives an icon the little "pop" of a like button: when switched on it squashes, overshoots and
settles back; when switched off it takes a quick small press. Together with `heartBurst` (the flying dots) it is the
feel of `LikeButton`, `FollowButton` and the PostCard double-tap. It works on any element, not only hearts.

## When to use

- A toggle where the on state should feel rewarding: like, favourite, bookmark, follow.
- The particles and ring around it: **heartBurst(host)**.
- A button that does it all: **LikeButton**.
- Pressed or hover feedback for ordinary buttons: the theme already has it; this is a one-off animation you trigger.

## How it works

It runs a transform animation on `el` through the motion engine and returns immediately:

- `on = true`: scale 1 → 0.62 → 1.32 → 0.94 → 1 over 560 ms (squash, overshoot, settle).
- `on = false`: scale 1 → 0.8 → 1 over 220 ms (a small press, no celebration).

The element ends at its normal size. Only `transform` is animated, so layout does not move, but the element should be
able to scale (an inline `<svg>`, an `inline-block`, a flex child; a plain inline `<span>` does not transform).

## Parameters

- `el` — the element to animate, usually the icon.
- `on` — `true` for the pop (the new state is "liked"), `false` for the small press.

## Returns

Nothing (`void`).

## Example

```tsx
import { heartPop, IconButton } from "march/ui";
import { heart } from "march/icons";

function Favorite(props: { saved: boolean; toggle: () => void }) {
  let btn!: HTMLElement;
  return <IconButton ref={btn} icon={heart} label="Favorite" pressed={props.saved}
    on:click={() => {
      props.toggle();
      // the new state is the opposite of the current prop
      heartPop(btn.querySelector("svg") ?? btn, !props.saved);
    }} />;
}
```

## Common mistakes

- Passing the wrong state: pass the state it is going **to** (`!props.saved` in a click handler that has not updated
  yet), or the pop plays when un-liking.
- Animating an element that also has its own `transform` in CSS: the animation replaces it while it runs.
- Calling it on a sequence of clicks that outpace the animation: each call starts its own; that is fine for a heart, but
  do not use it for continuous values.
