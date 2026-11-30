`pathSampler(d)` prepares an SVG path once and gives you a function `at(p)` that tells where you are, and which way you
are heading, at any fraction `p` of the path's length: `at(0)` is the start, `at(0.5)` the middle by distance, `at(1)` the
end. You get `{ x, y, angle }`. It is the engine behind `followPath` (an element riding along a route), and you can use it
directly to place many things along a path: labels on a chart line, beads on a necklace, a car on a road drawn on a canvas.

It works from the `d` string only, with no DOM, so it can be used for canvas, WebGL, the server or tests.

## When to use

- Place or draw things at positions along a path, including on a canvas: **pathSampler**.
- Make an element (SVG or HTML) travel along a path with an animation: **followPath**, which uses this.
- Just the length: **pathLength**.
- The browser's live measure for an element on the page: `path.getPointAtLength()`.

## How it works

The path is flattened once into a polyline (each curve becomes 16 segments), and the cumulative length along it is stored.
Each call to `at(p)` clamps `p` to 0..1, turns it into a distance, finds the segment that contains that distance by binary
search and interpolates inside the segment. So building the sampler costs a bit; calls to `at` are cheap. Keep the sampler
and call it as often as needed.

The position is in the path's coordinate units. `angle` is the direction of the segment in degrees: 0 points along +x
(right), 90 points along +y, which in SVG and canvas is down. Use it to rotate things so they face forward.
`p` is the fraction of the length, not of the time or of the parameter: equal steps in `p` are equal distances along the
curve, so objects stay evenly spaced even where the curve is tight.

If the path has several subpaths, they follow one another in one run, with no line between them: the jump from one subpath to the next has no
length, so the total is the same as `pathLength`.

## Parameters

- `d` - the path data string.

## Returns

A function `(p: number) => { x: number; y: number; angle: number }`. For an empty path it returns `{ x: 0, y: 0, angle: 0 }`.

## Example

```ts
import { pathSampler } from "march/motion";

const road = pathSampler("M20 160 C 80 20, 180 20, 240 160");

// draw 12 evenly spaced markers along the curve on a canvas, each turned along the road
function drawMarkers(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i <= 11; i++) {
    const { x, y, angle } = road(i / 11);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillRect(-6, -2, 12, 4);
    ctx.restore();
  }
}
```

## Common mistakes

- Creating the sampler inside the loop or on every frame: parse once, call `at` many times.
- Treating `p` as time with easing: `at` is linear in distance. Apply the easing to `p` before calling it.
- Expecting the angle in radians: it is in degrees.
- Expecting the gap between subpaths to be walked: the sampler jumps from the end of one subpath to the start of the next at no cost, so a point moving along `p` reappears at the next subpath.
