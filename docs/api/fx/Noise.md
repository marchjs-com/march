`Noise` is a wrapper `<div>` that lays a faint film-grain texture over its own surface. A flat colour or a smooth
gradient looks digital; a little grain makes it feel printed or photographic and hides colour banding in gradients.

## When to use

- A hero, card or section background that should have a subtle tactile grain: wrap it in **Noise**.
- A moving or glowing background: `Aurora`, `Particles`.
- If you already have an element and only want the grain, add the CSS class `m-noise` to it instead of wrapping: the
  component is exactly a `div` with that class.

## How it works

`Noise(props)` returns `<div class="m-noise {class}">` containing `props.children`. All the visual work is CSS in
`march/motion/motion.css` (load that stylesheet; `march/fx/fx.css` does not contain it):

- `.m-noise` sets `position: relative; isolation: isolate`, which makes a local stacking context so the grain stays
  inside this box.
- `.m-noise::after` is an absolutely positioned overlay (`inset: 0`, `z-index: -1`, `pointer-events: none`) with
  `opacity: 0.08` and `mix-blend-mode: overlay`, filled with an inline SVG `feTurbulence` fractal-noise tile (160 px,
  repeated). Because the overlay is behind the box's content (`z-index: -1` inside the isolated context) but above its
  background, text and controls stay sharp and clickable while the background gets the grain.
- The grain is static: nothing is animated, nothing runs in JavaScript, and it costs one SVG data URI and a blend.

Only the `class` and `children` props are used. Other props (`style`, `id`, `aria-*`) are not forwarded; for those use a
plain element with the `m-noise` class.

## Props

- `children`: the content shown above the grain. Any nodes.
- `class`: extra classes on the wrapper, such as your own background colour or gradient (the grain needs a background
  of the box to show on).

## Example

```tsx
import { Noise } from "march/fx";
import "march/motion/motion.css";

function PricingCard() {
  return (
    <Noise class="pricing-card">
      <h3>Pro</h3>
      <p>Everything you need to ship.</p>
    </Noise>
  );
}
```

```css
/* The grain is drawn over this background */
.pricing-card {
  padding: 2rem;
  border-radius: 1rem;
  background: linear-gradient(135deg, #6d5dfc, #22d3ee);
  color: white;
}
```

## Common mistakes

- Forgetting `march/motion/motion.css`: without it the wrapper is a plain `div` and no grain appears.
- Expecting grain on a transparent box: the overlay needs a visible background to blend with.
- Passing `style` or `id` to `Noise` and expecting them on the `div`: only `class` and `children` are used.
