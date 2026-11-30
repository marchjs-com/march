`configurePerf` sets how many timings the performance manager remembers and what its marks are called. The manager
(`perf()`) measures how fast your page feels: the Core Web Vitals (LCP, CLS, INP) plus FCP and TTFB as reactive values
with a rating, your own marks and measures, timed functions and long tasks, all from the browser's
`PerformanceObserver`.

## When to use

- You time many operations and want `perf().measures()` to keep more (or fewer) of them: `keep`.
- The `m:` prefix clashes with other tooling in the browser's Performance panel: `prefix`.
- You do not need it to read vitals or time code; those work with the defaults.

## How it works

`configurePerf(config)` merges the options and disposes the live manager: observers stop and the values it had
collected are lost. The next `perf()` call starts new observers (they begin when `perf()` is first called, so call it
early, for example at start-up, to catch LCP and CLS). Vitals are reactive: `perf().vital("lcp")` returns
`{ value, rating }` or `undefined` until measured. Ratings follow Google's limits: good, needs-improvement, poor.

## Parameters

- `config.keep` — how many finished measures `measures()` keeps; older ones drop off. Default `50`.
- `config.prefix` — text put before the names of marks and measures written to the browser's timeline, so they are
  easy to find. Default `"m:"`.

## Returns

Nothing (`void`).

## Example

```ts
import { configurePerf, perf, logger } from "march/managers";

configurePerf({ keep: 200, prefix: "shop:" });

const p = perf(); // start observing early
p.onReport((m) => logger().child("perf").info(m.name, { ...m })); // every vital update and measure

const users = await p.time("load users", () => fetch("/api/users").then((r) => r.json()));
```

## Common mistakes

- Calling `perf()` late (after the page loaded): the vitals that already happened are missed.
- Reconfiguring at run time: it throws away vitals collected so far.
