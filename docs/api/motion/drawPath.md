`drawPath(targets, options)` draws SVG strokes as if a pen were tracing them: a signature that writes itself, an icon
that outlines in, a chart line that grows. It works on `path`, `line`, `polyline`, `polygon`, `circle`, `rect` and `ellipse`
elements and returns an engine `Playback`, so global speed, "pause all" and reduced motion apply. It does not need to measure the
shape's length.

## When to use

- A line drawing that appears (logo outline, check mark, route line): **drawPath**.
- One path turning into another: `morphPath` (same module). An element travelling along a path: `followPath`.
- Erasing a line: **drawPath** with `{ from: 1, to: 0 }`.
- A fade or a transform on an SVG element: **animate**.

## How it works

The trick is the stroke dash. For each element `drawPath` sets `pathLength="1"` (the whole stroke now has length 1, whatever its
real size), `stroke-dasharray: 1 1` (one dash as long as the stroke, then a gap as long as the stroke) and animates
`stroke-dashoffset` from `1 - from` to `1 - to`. At offset 1 the dash is pushed out of the shape (nothing visible); at 0 the whole stroke shows.

Only strokes are drawn: the element needs a `stroke` colour and a `stroke-width`; a fill is not affected, so use `fill="none"` for a pure
drawing. Because `pathLength` is overwritten, do not rely on a `pathLength` you set yourself.

## Parameters

- `targets`: an element, a list (`NodeList`, array, `HTMLCollection`) or a CSS selector string (resolved with `options.root`, default the document).
- `options` (`DrawOptions`): `from` (default 0) and `to` (default 1) are the drawn fractions at the start and end, plus any `animate`
  option. Defaults: `duration` 900 ms, `easing` `"in-out"`, `fill: "forwards"`. Use `stagger` to draw several strokes one after another.

## Returns

The `Playback`.

## Example

```tsx
import { drawPath } from "march/motion";

function Signature() {
  let svg!: SVGSVGElement;

  // Draw the strokes one after another when the button is pressed
  const write = () => drawPath(svg.querySelectorAll("path"), { duration: 1200, stagger: 150 });

  return (
    <div>
      <svg bind:this={svg} viewBox="0 0 200 60" fill="none" stroke="currentColor" stroke-width="3">
        <path d="M10 40 C 30 0, 50 60, 70 20" />
        <path d="M90 40 L 190 40" />
      </svg>
      <button on:click={write}>Write</button>
    </div>
  );
}
```

## Common mistakes

- Forgetting a stroke (`stroke="currentColor"`): there is nothing to draw.
- Expecting dashes: `drawPath` takes over `stroke-dasharray` of the elements it draws.
- Drawing a filled shape and expecting the fill to follow the stroke: the fill is always fully shown.
