`magnet` is a `use:` action that makes an element **lean toward the pointer** while the pointer is over it, as if the
element were attracted to it by a magnet. When the pointer leaves, the element springs back with a little wobble. It
suits buttons, logos and cards that should feel alive under the cursor.

## When to use

- A call-to-action button or a navigation icon that follows the mouse a little.
- Not for 3D tilting (`tilt`), for layers that shift at different depths (`hoverParallax`), or for press feedback
  (`press`).
- Touch-only interfaces: there is no hover, so there is nothing to attract.

## How it works

While the pointer moves over the element, the action measures the pointer's distance from the element's centre and
translates the element by that distance multiplied by `strength` (`transform: translate3d(x, y, 0)`). Updates are batched
to one write per frame. At the edge of a 100 px wide element, a pointer 50 px from the centre moves it 12.5 px with the
default `strength` of 0.25.

When the pointer leaves, the element animates from where it is to rest over 400 ms with an elastic ease-out, so it
overshoots slightly and settles. Under reduced motion the pointer is ignored and nothing moves. The cleanup the action
returns cancels the settle animation and removes the listeners.

The action owns the element's `transform` while it is hovered: do not set another transform on the same element (wrap
it in a parent for that).

## Options

Pass them as the action value: `use:magnet={{ strength: 0.4 }}`.

- `strength` (number, default `0.25`): how far the element follows. `0` does not move; `0.5` is half the pointer's
  offset; negative values push the element away.

## Example

```tsx
import { magnet } from "march/motion";

export function Cta() {
  return (
    // Padding gives the pointer room to pull the button before it touches the label
    <span class="cta-zone" style={{ display: "inline-block", padding: "16px" }}>
      <button class="primary" use:magnet={{ strength: 0.35 }}>Get started</button>
    </span>
  );
}
```

## Common mistakes

- Expecting it to attract from a distance: it reacts only while the pointer is over the element itself. For a larger
  reach, put the action on a bigger wrapper and let that wrapper move.
- Combining it with your own `transform` (or a CSS hover transform) on the same element: they overwrite each other.
- A high `strength` on a small button: the element can slide away from under the pointer and flicker between hover and
  leave. Keep it between 0.15 and 0.4 for small targets.
