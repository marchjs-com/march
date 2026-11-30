`hoverParallax` is a `use:` action that gives a container **depth under the pointer**. Children marked with
`data-depth` shift as the pointer moves over the container: layers with a bigger depth move more, so a background, a
middle layer and a foreground separate like a diorama. When the pointer leaves, the layers spring back. It is the
effect behind "hero card" and "glass card" designs.

## When to use

- A hero illustration made of stacked layers (sky, hills, character) that responds to the mouse.
- A card that should also tilt toward the pointer and show a moving highlight (`tilt`, `glare`).
- A single element that follows the pointer: `magnet`. A whole-element 3D tilt without layers: `tilt`. Layers that shift
  with the page scroll instead of the pointer: `parallax`.

## How it works

On `pointermove` the action measures the pointer inside the container as a point from -0.5 to 0.5 on each axis
(0 is the centre). Each layer, found with `selector` (default `[data-depth]`), gets
`translate3d(x * d, y * d, 0)` with `d = data-depth × depth` px. A layer without a number counts as `1`; a negative
depth moves layers away from the pointer. Writes are batched to one per frame, and only `transform` is touched.

- `tilt` (degrees): also turns the container itself, `perspective(900px) rotateX / rotateY`.
- `layerTilt` (degrees): also turns every layer about its own centre. For depth it needs a CSS `perspective` on the
  container.
- `glare`: writes the pointer's position inside each layer to the custom properties `--m-glare-x` and `--m-glare-y`
  (px), so a highlight drawn in CSS can follow.
- On `pointerleave` (default) each layer springs from where it is back to rest (spring-wobbly, 700 ms). With
  `hold: true` the pose stays where the pointer left; when the pointer returns anywhere, the layers ease there from the
  held pose, so they never jump.

With reduced motion pointer moves are ignored. The returned cleanup cancels springs and removes the listeners.

## Options

`{ depth, selector, tilt, layerTilt, hold, glare }`; all optional.

- `depth` (px, default `14`): the largest shift of a layer with `data-depth="1"`.
- `selector` (default `"[data-depth]"`): which descendants are layers.
- `tilt` (degrees, default 0), `layerTilt` (degrees, default 0), `hold` (default false), `glare` (default false).

## Example

```tsx
import { hoverParallax } from "march/motion"; // brings the `use:hoverParallax` action into scope

export function HeroCard() {
  return (
    // `perspective` makes the layer tilt readable; the action itself needs no setup
    <div class="hero" style={{ perspective: "800px" }} use:hoverParallax={{ depth: 18, tilt: 6, glare: true }}>
      <img class="layer" data-depth="0.3" src="/sky.png" alt="" />
      <img class="layer" data-depth="0.6" src="/hills.png" alt="" />
      <h2 class="layer" data-depth="1">Aurora</h2>
    </div>
  );
}
```

You can also call it as a function: `const off = hoverParallax(el, { depth: 12 })`; `off()` stops it.

## Common mistakes

- Layers positioned so that a shift reveals empty edges: make background layers larger than the container
  (`inset: -5%`) and `overflow: hidden` on the container.
- Putting `data-depth` on the container itself: only descendants are layers.
- Expecting it on touch screens: it listens to pointer movement, so there is no effect without hover.
