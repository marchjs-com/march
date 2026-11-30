`routeLoads(net?)` decides which `Net` instance carries the loading of **pages** (router routes) and **lazy parts**
(`lazy()` chunks). When those files go through `net`, they get the same priority rules, retry with backoff, events
(`net:start`, `net:done`, `net:error`) and pending counters as any request, so a flaky connection while opening a page
retries instead of leaving a blank screen.

## When to use

You usually do nothing: importing `march/net` already calls `routeLoads()` for the default `net`. Call it yourself to:

- send page loads through a **different** `Net` (a second instance with its own middleware or limits);
- turn it off with `routeLoads(null)`: loads then call the loader directly, with no retry or events (tiny apps, or
  tests that want the plain behaviour).

## How it works

`routeLoads` installs a load runner in the DOM layer. Each page or part load becomes a `request({ run })` on that Net,
with these settings:

- `category` is `"route"` for pages and `"part"` for lazy parts; the `key` is `load:<kind>:<name>`;
- `priority` is `"route"` for pages (it beats data requests and holds prefetches back) and `"data"` for parts;
- `policy: "parallel"`, `retry: 2` and `idempotent: true`, because loading a module twice is harmless.

There is no transport involved: `run` calls the dynamic `import()` and its result (the module) is the response.

## Parameters

- `n` — the `Net` to use. Default: the app's `net`. `null`: load directly, without a Net.

## Returns

Nothing (`void`).

## Example

```ts
import { net, createNet, routeLoads } from "march/net";

// a dedicated Net: page loads retry 4 times, nothing else is affected
const loader = createNet({ retry: { count: 4 } });
routeLoads(loader);

// plain loads again (no retry, no net events)
routeLoads(null);

// back to the default
routeLoads();

// a global progress bar can watch page loads
const loadingPage = () => net.pending("route") > 0;
```

## Common mistakes

- Expecting `net.pending("route")` to count loads of another instance: counters belong to the `Net` that ran them.
- Calling `routeLoads(null)` and forgetting it: nothing retries a failed chunk afterwards; call `routeLoads()` to
  restore the default.
