`heartBurst(host, options)` plays the celebration you see when you like a post: a ring grows and fades, and a
handful of small coloured dots fly out from the centre of an element. It is the effect behind `LikeButton`,
`FollowButton` and the double-tap-to-like on a `PostCard` photo; the motion engine exports it so you can put the same
moment on any element of your own.

## When to use

- A positive confirmation on something the person just did: liked, saved, followed, completed.
- The squashing heart itself (the icon that pops): **heartPop(el, on)**; the two are normally used together.
- A ready-made button: use **LikeButton** or **FollowButton**, which already call both.
- A constant decoration or a loading indicator: this is a one-shot effect, not a loop.

## How it works

It creates a `<span class="m-burst" aria-hidden="true">` layer inside `host`, animates its children with the motion
engine and removes the layer when the last animation finishes. Nothing is left in the DOM and nothing needs cleaning up.

- A ring starts small and fully visible and grows to 1.6 times while fading out (about half a second).
- `count` dots (default 10) fly out evenly around the circle, starting at the top, then shrink away (about 0.7 s).
  Odd dots travel a little less far and are smaller, which makes the burst look less mechanical.
- With `colors: "brand"` (the default) the dots take the four HADİ colours in turn; `"single"` gives them one colour
  (the theme's accent from the CSS).
- If the person asked their system for **reduced motion**, it does nothing at all.

`host` should be `position: relative` (or any positioned element) because the layer is placed over its centre.

## Parameters

- `host` — the element the burst appears over.
- `options.count` — number of dots (default 10).
- `options.radius` — how far the dots fly, in px (default 26; keep it in proportion to the element).
- `options.colors` — `"brand"` (default) or `"single"`.
- `options.ring` — `false` leaves out the ring (default true).

## Returns

Nothing (`void`). It starts the animation and returns immediately; you cannot cancel it.

## Example

```tsx
import { heartBurst, heartPop, Button } from "march/ui";
import { heart } from "march/icons";

function Like(props: { onLike: () => void }) {
  let $liked = false;
  let host!: HTMLElement;
  const toggle = () => {
    $liked = !$liked;
    heartPop(host.querySelector("svg")!, $liked);   // squash the icon
    if ($liked) heartBurst(host, { radius: 30 });    // dots and ring, only when liking
    props.onLike();
  };
  return <span ref={host} style="position: relative; display: inline-flex">
    <Button variant="ghost" icon={heart} pressed={$liked} on:click={toggle}>Like</Button>
  </span>;
}
```

## Common mistakes

- Calling it on a `position: static` host: the layer is then placed relative to a distant ancestor.
- Calling it repeatedly (every scroll or tick): each call adds its own layer; trigger it on a deliberate action.
- Expecting a visible effect for people who prefer reduced motion: it is skipped for them on purpose, so never rely on
  it to carry information.
