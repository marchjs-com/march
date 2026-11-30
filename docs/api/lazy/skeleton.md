`skeleton(kind)` creates the grey, shimmering placeholder shape that `lazy()` shows while a component downloads. It is a
single `div.m-lazy-skel.m-lazy-skel-<kind>` with `aria-hidden="true"`; the lines, rows, bars or fields of each kind are
drawn by CSS, so the element costs almost nothing. You rarely call it yourself: `lazy({ placeholder: "chart" })` does.
Call it when you build your own loading state and want it to look like March's.

## When to use

- A custom placeholder function for `lazy()` that should include a skeleton plus your own text: **skeleton**.
- A skeleton while your own data loads (not a code chunk): **skeleton**, or the `Skeleton` component of `march/ui` for
  finer control.

## Parameters

- `kind` — `"block"` (default), `"text"`, `"card"`, `"table"`, `"chart"`, `"form"` or `"none"`. The shape is chosen by
  the class suffix. Note that `"none"` as a `skeleton` argument still yields an (unstyled) element; to show nothing at
  all, use `placeholder: "none"` in `lazy()`, which skips creating it.

## Returns

A detached `Element`. Put it in your JSX like any node. It is hidden from assistive technology; mark the container with
`aria-busy` yourself if the wait matters to screen-reader users (`lazy()` does this on its slot).

## Example

```tsx
import { lazy, skeleton } from "march/lazy";

// a placeholder that shows a table skeleton under a caption
const Orders = lazy(() => import("./Orders.tsx"), {
  placeholder: () => (
    <div>
      <p class="muted">Loading orders…</p>
      {skeleton("table")}
    </div>
  ),
  height: "24rem",
});
```

## Common mistakes

- Expecting the 100 ms delay outside `lazy()`: that delay comes from the CSS of `lazy()`'s slot (`.m-lazy-slot.is-wait`),
  so a bare skeleton is visible at once.
- Giving it no height: with a bare `div` inside a container of unknown size the skeleton can be shorter than the content
  it stands for. Reserve the space with the parent.
