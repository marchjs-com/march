`tilt` makes an element lean toward the pointer in 3D, like a physical card that you tilt with your finger. While the
pointer moves over the element it rotates a few degrees around the horizontal and vertical axes, and when the pointer
leaves it eases back to flat. It is a `use:` action, so you attach it to the element and the listeners are cleaned up for
you. It also publishes the pointer position as two CSS variables so you can paint a moving glare on the card.

## When to use

- Cards, product images and call-to-action tiles that should feel tangible on hover (desktop and pen).
- Pulling an element a little toward the pointer without turning it: use `magnet`.
- Moving layers at different depths as the pointer moves: use `hoverParallax`.
- Do not use it on large text blocks or forms; the rotation makes small text blurry and hard to read.

## How it works

On every `pointermove` over the element it reads the element's box and computes where the pointer is as a fraction of
width and height, from -0.5 (left / top edge) to 0.5 (right / bottom edge). It writes this inline:

- `transform: perspective(Ppx) rotateX(...) rotateY(...)`, where the vertical position tilts around X (top edge tips
  away) and the horizontal position tilts around Y, each up to `max` degrees at the edge;
- `--m-tilt-x` and `--m-tilt-y`, the pointer position as a percentage of the box (`0%` to `100%`), for a glare: for
  example `background: radial-gradient(circle at var(--m-tilt-x) var(--m-tilt-y), #fff4, transparent 60%)`.

When the pointer leaves, the inline transform is removed and a 300 ms animation carries the element from its last tilt back
to rest. The release animation does not keep a fill, so the tilt works again the next time and nothing stays stuck.
Moving back in cancels the release at once and continues from the pointer.

With reduced motion enabled the action does nothing: no tilt, no variables. Options are read once.

The action writes `transform` inline; do not set your own `transform` on the same element (put it on a wrapper).

## Options

`use:tilt` takes an object, a number is not accepted:

- `max` - the largest rotation in degrees at the edges. Default 8.
- `perspective` - the CSS perspective in pixels; a smaller number is a stronger 3D effect. Default 800.

No value (`use:tilt`) uses both defaults.

## Example

```tsx
import { tilt } from "march/motion";

function PricingCard(props: { name: string; price: string }) {
  return <article
    class="card"
    use:tilt={{ max: 10, perspective: 900 }}
    style="position: relative; transform-style: preserve-3d; border-radius: 16px; padding: 24px; overflow: hidden"
  >
    {/* The glare follows the pointer through the CSS variables the action writes. */}
    <div style="position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at var(--m-tilt-x, 50%) var(--m-tilt-y, 50%), rgb(255 255 255 / .25), transparent 55%)" />
    <h3>{props.name}</h3>
    <p>{props.price}</p>
  </article>;
}
```

## Common mistakes

- Putting `tilt` and your own CSS `transform` (or another action that writes `transform`, such as `magnet` or `drag`)
  on the same element: they overwrite each other. Nest two elements instead.
- Expecting touch tilt. It listens to pointer movement over the element; on a touchscreen there is no hover, so it
  mostly applies to mouse and pen.
- A very large `max` (above about 15): the content stretches and text becomes unreadable.
