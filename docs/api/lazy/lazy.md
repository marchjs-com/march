`lazy(load, options)` turns a component that lives in its own file into a component whose code is downloaded only when
it is needed. You write `const Chart = lazy(() => import("./SalesChart.tsx"))` and use `<Chart />` like any other
component. The first time it is rendered, March fetches the chunk, shows a placeholder in the exact space the component
will take, and swaps the real component in when it arrives. Heavy parts (charts, editors, maps, rarely opened dialogs)
stay out of the first download, so the first page appears sooner.

## When to use

- A heavy or rarely used component inside a page: **lazy**.
- A whole page: you do not need it; routes are already split per page by the router and preloaded with all their chunks.
- A component that is always visible on first paint: import it normally; splitting it only adds a request.

## How it works

`lazy` returns a component with two extras: `preload()` (start downloading now, returns a promise of the component) and
`loaded` (true once it has arrived). Rendering one creates a slot `div.m-lazy-slot` with `aria-busy="true"` while it
waits. The load goes through `runLoad`, so it is announced to `onLoad`, goes through `march/net` (retry, priority) and
uses the build manifest to preload every chunk of the import at once.

- The slot reserves its final size from `height` or `aspect`, so nothing jumps when the component arrives.
- A themed skeleton (see `placeholder`) fades in only after 100 ms, so a cached chunk shows no flicker; a thin progress
  line appears after 300 ms. When the component arrives it fades in and its children stagger in (transform and opacity
  only, off with `prefers-reduced-motion`).
- A failed load is retried automatically after 0.4 s, 1.2 s and 3.6 s while the skeleton stays. If it still fails, the
  page reloads once (never twice within 30 seconds), because the usual cause is a chunk of an old build removed by a new
  deploy. Only then does the slot show "Could not load this part." with a "Try again" button (`role="alert"`).
- After it has loaded once, every later render is synchronous: no skeleton, no slot.
- The component is created under the owner that rendered the slot, so context and cleanup work as usual.

## Parameters

- `load` — `() => import("./X.tsx")`. The module's default export is used, or a function module itself. Use a plain
  arrow function; the compiler tags it with the manifest key.
- `options.when` — when to start: `"immediate"` (default, on first render), `"idle"` (after the first paint, when the
  browser is idle), `"visible"` (when the slot is within 300 px of the viewport), `"interaction"` (first hover, focus or
  touch on the slot).
- `options.placeholder` — skeleton while waiting: `"block"` (default), `"text"`, `"card"`, `"table"`, `"chart"`,
  `"form"`, `"none"`, or a function `(props) => node` for your own.
- `options.height` / `options.aspect` — reserved size: a CSS length (`"16rem"`) or a ratio (`"16 / 9"`).
- `options.pick` — a named export to use instead of `default`, e.g. `lazy(() => import("march/charts"), { pick: "LineChart" })`.
- `options.retries` — automatic retries (default 3; 0 shows the error at once and skips the page reload).
- `options.fallback` — deprecated; use `placeholder` with a function.

## Returns

A component `(props) => node` with `.preload()` and `.loaded`.

## Example

```tsx
import { lazy } from "march/lazy";

// the chart code is a separate chunk, fetched when the placeholder scrolls near the viewport
const SalesChart = lazy(() => import("./SalesChart.tsx"), { when: "visible", placeholder: "chart", height: "16rem" });
const Editor = lazy(() => import("./Editor.tsx"), { when: "interaction", placeholder: "card", height: "20rem" });

function Report(props: { rows: number[] }) {
  return (
    <section>
      <SalesChart rows={props.rows} />
      {/* warm the editor up when the pointer approaches the button */}
      <button on:pointerenter={() => Editor.preload()}>Open editor</button>
      <Editor />
    </section>
  );
}
```

## Common mistakes

- Omitting `height`/`aspect` for a tall component: the page jumps when it arrives. Reserve the space.
- Wrapping a component you import elsewhere statically: the chunk is then not split at all.
- Using `when: "interaction"` for something the user must see: nothing loads until they touch it.
