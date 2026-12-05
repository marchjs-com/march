`mountIsland` puts a March component into one element of a page that March does not own: a React or Next.js app, a
Vue or Svelte app, a server-rendered page. The rest of the page keeps its framework; inside the element March draws and
updates as it always does. It is how you move an app to March one piece at a time, or use one March component (a
chart, an editor, a table) in an app you are not rewriting.

## When to use

- Migrating: convert one component with `march convert`, mount it where the old one was, keep the rest.
- One heavy or interactive March part (a data table, a photo editor) inside an app written with another framework.
- From React, `reactIsland` wraps this in a React component; from any other code call `mountIsland` yourself.

## How it works

`mountIsland(Comp, el, props)` renders `Comp` into `el` and returns `{ el, update, unmount }`. Every prop is held in
its own signal and the component receives live props, so `update({ data })` changes only that prop, and only the
parts of the tree that read `props.data` draw again: the component does not run again. A prop that was not given at
mount is live too (it reads `undefined` until `update` sets it). Functions are passed as they are, so a callback prop
(`onSelect`) reaches the host framework. `unmount()` removes the tree and disposes its effects, timers and listeners;
after it, `update` does nothing visible.

The element belongs to the island: do not let the host framework render children into it.

## Example

```ts
import { mountIsland } from "march/island";
import { SalesChart } from "./SalesChart.tsx"; // a March component

const el = document.getElementById("sales")!;
const chart = mountIsland(SalesChart, el, { rows: [], onSelect: (row: unknown) => console.log(row) });

// later, from the host app's own state handling
chart.update({ rows: await fetch("/api/sales").then((r) => r.json()) });

// when the host removes that part of the page
chart.unmount();
```

## Common mistakes

- Calling `mountIsland` again on each change: it mounts a second tree. Call `update` instead.
- Forgetting `unmount` when the host removes the element: the March effects keep running.
- Passing the host framework's elements (React children, Vue VNodes) as props: March cannot draw them; pass data and
  callbacks.
