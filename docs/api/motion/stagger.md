`stagger` builds a delay function for animating many elements so that they do not all start at once but one after
another, like a wave. You give it the time between neighbours and where the wave starts; it returns `(i, total) =>
delay in ms`, which you pass as the `stagger` option of `animate()` or a timeline step.

## When to use

- A list, grid or row of items should enter or react in sequence: **stagger**.
- You just want a list to come in with a ready-made preset: `staggerIn(items, { preset: "rise" })`, which uses this.
- Items that are added or removed over time: `animateList`; a single fixed delay for one element: the `delay` option.

## How it works

`stagger(each, options)` returns a function. For the item at index `i` out of `total`, it computes how far that item
is from the starting point and multiplies that distance by `each` ms (plus an optional `start`). It does not touch any
element; the animation engine calls it for every target of the animation. With `animate(targets, …)` the `total` is the
number of targets, so you rarely pass it yourself. Distance is a count of steps in a list (`from: "start"` gives
0, 1, 2 …) or, with `grid`, the straight-line distance in cells, so a wave spreads out in a circle.

## Parameters

- `each` — ms between neighbours, default 40.
- `options.from` — where the wave starts: `"start"` (default), `"end"`, `"center"`, `"edges"` (both ends toward the
  middle), or an index number.
- `options.grid` — `[columns, rows]`: the delay grows with the distance in the grid (index is row-major), so
  `from: "center"` gives a ripple from the middle cell.
- `options.ease` — an easing that reshapes the spread (for example `"in"` keeps the first items close together and spaces the later ones further apart).
- `options.start` — ms added to every delay.
- `options.total` — force the item count when you call the function yourself.

## Returns

A function `(i: number, total?: number) => number`: the delay in ms for item `i`.

## Example

```tsx
import { animate, stagger } from "march/motion";

function Gallery(props: { photos: string[] }) {
  // a 4-column grid: the cards pop in as a ripple spreading from the centre
  const enter = (grid: HTMLElement) => {
    animate(Array.from(grid.children), [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }], {
      duration: 500, easing: "back", fill: "backwards",
      stagger: stagger(60, { from: "center", grid: [4, Math.ceil(props.photos.length / 4)] }),
    });
  };
  return <div class="grid" use:enter>{props.photos.map((src) => <img src={src} alt="" />)}</div>;
}
```

## Common mistakes

- A huge `each` on a long list: 200 items at 100 ms is a 20-second entrance; keep the total under about a second.
- Passing `grid` with the wrong column count: the wave looks skewed. The columns must match your CSS grid.
- Forgetting `fill: "backwards"`: before their turn the items would sit visible in their final state, then jump.
