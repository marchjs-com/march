`followPath(el, path, options)` moves an element along an SVG path: a dot along a road on a map, a plane along a curve, a
marker along a chart line. Every frame it asks the path for the point and direction at the current progress and places
the element there; optionally it turns the element to face the direction of travel and draws a trail behind it.

## When to use

- Movement along a curve that a straight `transform` keyframe cannot express.
- A "progress along a route" effect, with `from` and `to` to travel only part of it.
- Drawing the path itself (a stroke that appears): `drawPath()`. Turning one shape into another: `morphPath()`.
  Both are in the same SVG family and can run together with `followPath` in one `timeline()`.

## How it works

The path is read once: a `d` string, or a path element whose `d` attribute is read at call time. It is flattened into
points and measured, so progress `p` between 0 and 1 maps to a distance along the path (length, not parameter, so speed
is even on curves). `animateValue(from, to, …)` then runs on the engine clock and calls a placement function with `p`
each frame, so global speed, "pause all" and reduced motion apply. The element is placed immediately at `from` before
playback starts.

How it is placed depends on the element:

- **SVG element**: the `transform` attribute is set to `translate(x y)` plus `rotate(r)`, in the SVG's user units.
- **HTML element**: `style.transform` is set to `translate(xpx, ypx)` plus `rotate(rdeg)`. The coordinates are in the
  element's offset parent, so draw the path in that coordinate space and position the element at the parent's top left
  (for example `position: absolute; left: 0; top: 0`). This replaces any other `transform` on the element.

The rotation is `angle`, plus the path's tangent when `rotate` is true. With `trail`, the stroke element gets
`pathLength=1` and a dash pattern, and its dash offset follows the progress so the line is drawn up to the element.

## Parameters

- `el` (`Element`): the element to move.
- `path` (`string | Element`): a `d` string or a `<path>` element. Use one continuous subpath: with several, the
  subpaths are joined by straight jumps.
- `options`: every `animate()` timing option (`duration` default 2000, `easing` default `"in-out"`, `iterations`,
  `delay`, `onComplete`, …) plus:
  - `rotate` (boolean, default false): turn with the tangent.
  - `angle` (degrees, default 0): extra rotation, e.g. 90 for an arrow drawn pointing up.
  - `from`, `to` (0..1, defaults 0 and 1): the part of the path to travel.
  - `trail` (`Element`): a path, line or polyline over the same route, drawn up to the element.

## Returns

A `Playback`.

## Example

```ts
import { followPath } from "march/motion";

const route = "M20 120 C 80 20, 160 20, 220 120 S 360 220, 420 100";
const svg = document.querySelector("svg")!;
const plane = svg.querySelector<SVGGElement>("#plane")!;
const trail = svg.querySelector<SVGPathElement>("#route-line")!; // same `d` as `route`, stroke only

// The plane flies the route, always pointing along it, leaving a line behind
const flight = followPath(plane, route, { rotate: true, angle: 0, trail, duration: 3000, easing: "linear" });
await flight.finished;
```

## Common mistakes

- Using an HTML element that is not positioned at its offset parent's origin: the translate is added to its natural
  position, so it lands somewhere else.
- Passing a path with several `M` commands and expecting separate stretches: they are chained.
- Setting your own `transform` on the element during the animation: `followPath` overwrites it every frame.
