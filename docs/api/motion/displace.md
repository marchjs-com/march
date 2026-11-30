`displace(el, options)` distorts an element with an SVG turbulence filter and then lets the distortion calm down: the
element looks like it is seen through rippling water or heat haze and settles into focus. It is a "glitch in", "water in" or
"shockwave" effect. The strength of the distortion is an engine value, so the global speed, "pause all" and reduced motion
reach it like any other animation.

## When to use

- A dramatic entrance or exit for a hero image, a title or a card: **displace**.
- A directional blur that settles to sharp (motion blur): `filterBlur` from the same module.
- A liquid, merging look between shapes: `goo`.
- A calm fade or slide: **animate**. Displacement is heavy to paint on big elements, so use it sparingly.

## How it works

Each call builds its own SVG filter (an `feTurbulence` noise plus an `feDisplacementMap`) inside a hidden 0x0 `<svg>` that it
inserts right after the element, and sets the element's inline `filter` to `url(#id)`. It then runs an animation of the
displacement `scale` from `from` to `to` with `animateValue`, rewriting the filter attribute each frame.

- When the animation completes and `to` is 0 (the default), the filter is removed, the SVG node is removed and the element's previous
  inline `filter` is restored. If you animate to another value, or pass `keep: true`, the filter stays.
- The noise is fixed (`fractalNoise` with your `seed`), so the picture is repeatable. `frequency` sets how fine the ripples are
  (low is broad waves, high is grain).
- Because it only uses CSSOM and an inserted SVG node (no inline style strings), it is compatible with a strict Content Security Policy.

## Parameters

`options` (`DisplaceOptions`, everything optional) extends the animation options:

- `from` (default 50): start displacement in pixels.
- `to` (default 0): end displacement.
- `frequency` (default 0.015): base frequency of the noise.
- `octaves` (default 2): layers of noise; more is more detail and more cost.
- `seed` (default 3): a different seed gives a different pattern.
- `keep` (default false): keep the filter after the animation.
- Any `animate` option: `duration` (default 800), `easing` (default `"out"`), `delay`, `onComplete`...

## Returns

The `Playback` of the displacement animation.

## Example

```tsx
import { displace } from "march/motion";

function Hero(props: { src: string }) {
  let img!: HTMLImageElement;

  // Ripple in when the image has loaded
  const onLoad = () => displace(img, { from: 80, to: 0, frequency: 0.02, duration: 1200 });

  return <img bind:this={img} src={props.src} on:load={onLoad} alt="" />;
}
```

## Common mistakes

- Cancelling the Playback and expecting a clean element: the filter is cleaned up only on completion; call it with `keep: false`
  and let it finish, or remove the filter yourself.
- Using it on many elements at once: each call adds a filter and an SVG node.
- A very high `from` on a large element: the effect reads as broken rather than dramatic.
