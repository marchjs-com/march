`shapeMorph` smoothly changes the outline of an element from one shape to another, for example a circle avatar that
turns into a star on hover, or a button that becomes a hexagon while selected. It animates the element's `clip-path`
between two `polygon()` outlines from `shapePolygon`, with a spring easing by default.

## When to use

- A badge, avatar, icon holder or decoration that should change its silhouette: **shapeMorph**.
- A static cut-out with no animation: `clip-path: shapePolygon("star")`.
- An element growing out of another element's box (a button becoming a dialog): `morph`.
- One SVG path becoming another: `morphPath`; a tiny icon morph (play to pause): `morphIcon`.

## How it works

The shapes are `circle`, `square`, `triangle`, `diamond`, `hexagon`, `star`, `blob` and `flower`, all with the same
number of points (60, or `options.points`), so any pair can be interpolated.

- The element remembers its current shape in `data-m-shape`; the first call starts from the element's whole box (an
  unclipped element has no outline yet), so a square element starts as a square and no jump happens. Later calls start from the
  outline on screen, even in the middle of a morph.
- The end outline is written to the inline `clip-path` at once and the animation goes from the previous outline to it,
  so the element ends in the new shape and stays there.
- If you call it again while a morph is running, it continues from the outline currently on screen rather than jumping
  to the last target.
- The default timing is 650 ms with the `spring` easing; anything in `options` (it accepts all `animate` options:
  `duration`, `easing`, `delay` …) overrides it. The animation runs on the motion engine, so global speed, pause and
  reduced motion apply.

## Parameters

- `el` — the element to cut.
- `to` — the target `ShapeName`.
- `options` — animate options plus `points` (default 60). Use the same `points` on every call for one element.

## Returns

The `Playback` of the morph (`await p.finished`, `p.cancel()`).

## Example

```tsx
import { shapeMorph, type ShapeName } from "march/motion";

function ShapeBadge(props: { src: string }) {
  let $shape: ShapeName = "circle";
  let el: HTMLElement;
  const go = (s: ShapeName) => { $shape = s; shapeMorph(el, s); };
  return (
    <div class="badge-wrap">
      <img bind:this={el} src={props.src} alt="" class="badge"
        on:pointerenter={() => go("star")} on:pointerleave={() => go("circle")} />
      <p>{$shape}</p>
    </div>
  );
}
```

## Common mistakes

- Giving the element a `border-radius` and expecting the first morph to start from that rounded outline: it starts from
  the whole box (the radius is not a `clip-path`). Give the element a `clip-path` polygon of the same point count
  yourself if the first outline must differ.
- Changing `points` between calls: the point counts no longer match and the browser snaps instead of morphing.
- Putting a CSS `transition` on `clip-path` as well: two systems animate the same property.
