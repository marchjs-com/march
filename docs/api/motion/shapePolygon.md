`shapePolygon` returns the CSS `polygon(...)` outline of a named shape, so you can cut an element into that shape with
`clip-path`. It supports `circle`, `square`, `triangle`, `diamond`, `hexagon`, `star`, `blob` and `flower`. Every
shape is sampled at the same number of points, at the same angles around the centre, which is what lets any shape
morph smoothly into any other: the browser interpolates two `polygon()` values point by point only when they have the
same number of points.

## When to use

- Static clipping of an avatar, a thumbnail or a decoration into a star, a hexagon or a blob: `clip-path:
  shapePolygon("hexagon")`.
- An animated change from one shape to another: `shapeMorph(el, "star")`, which uses this function for you.
- A shape that is not in the list: write a `polygon()` with the same number of points yourself, or use an SVG path
  with `morphPath`.

## How it works

For each of `n` points (default 60) the function walks around the centre starting at the top, asks the shape for its
radius at that angle, and writes the point as percentages of the element's box (the centre is 50 % 50 %, and a radius of
1 reaches 50 %). So the result scales with the element and needs no unit. A `circle` has radius 1 at every angle;
`square` and `diamond` use a straight-sided shape (the square is scaled by 1.3 so it fills the box); `triangle` and `hexagon` are regular polygons; `star` is a five-point star whose inner radius is
45 %; `blob` is a smooth irregular outline; `flower` has three rounded petals. An unknown name falls back to a circle.

## Parameters

- `shape` — one of the `ShapeName` values above.
- `n` — number of points, default 60. Use the same `n` for shapes you want to morph between.

## Returns

A string such as `polygon(50% 0%, 53.14% 0.2%, …)`, ready for `clip-path`.

## Example

```tsx
import { shapePolygon } from "march/motion";

function Avatar(props: { src: string }) {
  // the photo is cut into a hexagon; no extra markup or SVG mask
  return <img src={props.src} alt="" style={{ width: "96px", height: "96px", clipPath: shapePolygon("hexagon") }} />;
}
```

## Common mistakes

- Mixing point counts: `shapePolygon("star", 60)` and `shapePolygon("circle", 30)` cannot morph; the browser flips
  between them.
- Using it on an element with `overflow: visible` content such as a shadow: `clip-path` also clips shadows and
  outlines outside the box.
- Expecting a non-square element to keep the shape's proportions: the percentages follow the box, so a wide box
  stretches the shape.
