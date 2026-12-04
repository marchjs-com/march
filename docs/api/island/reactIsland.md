`reactIsland` turns a March component into a React component, so a React or Next.js app can use it like any of its
own: `<Chart data={rows} onSelect={setRow} />`. React owns the host element; March owns what is inside it and updates
only what the changed props touch.

## When to use

- Moving a React app to March one component at a time: convert a component with `march convert`, wrap it with
  `reactIsland`, and use it where the React one was.
- Using a March component (a table, an editor, a chart) in a React or Next.js app.

## How it works

`reactIsland(React, Comp, { tag, className })` returns a function component. You pass your app's own React module, so
March has no React dependency and works with the version you have. After its first render in the browser it mounts
the March component into its host element (`mountIsland`); on every render it passes the props through (`update`:
only changed values make March draw); when React removes it, the island unmounts with its effects. `children` are
React's and are not passed to March.

On the server it renders the empty host (`<div data-march-island="">`) and mounts in the browser, so server rendering
and hydration work. In the Next.js App Router, create the wrapper in a file that starts with `"use client"`.

## Example

```tsx
"use client";
import * as React from "react";
import { reactIsland } from "march/island";
import { SalesChart as MarchSalesChart } from "./march/SalesChart.tsx";

export const SalesChart = reactIsland(React, MarchSalesChart, { className: "sales" });

export function Dashboard({ rows }: { rows: { month: string; total: number }[] }) {
  const [picked, setPicked] = React.useState<string | null>(null);
  return (
    <section>
      <SalesChart rows={rows} onSelect={(row: { month: string }) => setPicked(row.month)} />
      <p>{picked ?? "Pick a month"}</p>
    </section>
  );
}
```

## Common mistakes

- Calling `reactIsland` inside a component: it makes a new component type on every render and React remounts it.
  Create it once, at module level.
- Passing React elements as props or children: March cannot draw them; pass data and callbacks.
- Using it in a Next.js server component: the wrapper needs the browser; put it in a `"use client"` file.
