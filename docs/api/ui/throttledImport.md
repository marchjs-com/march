`throttledImport(url)` is a dynamic `import()` that waits as long as the file would take on the throttled network. The
browser's `fetch` wrapper cannot slow `import()` (module loading is done inside the browser), so a tool that wants
"what does this feel like on slow 3G?" for lazily loaded code calls this function instead of `import()`.

## Parameters

- `url` — the module address (absolute or relative to the page).

## Returns

A `Promise<unknown>` of the module namespace, like `import(url)`. Cast it to your module type
(`(await throttledImport(url)) as typeof import("./chart.ts")`).

## How it works

If the throttle applies (no bypass, a limit is set, the call is inside the scope) and the address is `http:` or
`https:`, the file is first downloaded through `throttledFetch` with `kind: "module"` using the page's real fetch, the
whole body is read (this takes latency plus size ÷ incoming speed, and shows in the waterfall), and only then
`import(url)` runs. The browser normally reuses the bytes it just fetched from its cache, so the second step is fast.
Other protocols (`blob:`, `data:`), or when no throttle applies, go straight to `import(url)`. Offline: it rejects with
the offline `TypeError`, as the network would.

Only the file named by `url` is slowed. Modules it imports statically are fetched by the browser normally; to slow them
too, load them through `throttledImport` as well.

## Example

```ts
import { throttledImport } from "march/ui";

// A preview runtime that wants slow-network behaviour for each lazy module
async function loadChart() {
  const mod = (await throttledImport("/modules/chart.js")) as { drawChart: (el: Element) => void };
  mod.drawChart(document.querySelector("#chart")!);
}
```

## Common mistakes

- Expecting the nested imports of the module to be slowed: they are not.
- Using it for app code in production: it is a testing aid. Without an installed throttle and a profile it only adds an
  `import()` indirection.
