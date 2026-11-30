`THRESHOLDS` is the table of limits March uses to rate a Core Web Vital. For each metric it holds two numbers,
`[good, poor]`: a value up to the first is rated `"good"`, a value above the second is `"poor"`, and anything between is
`"needs-improvement"`. The numbers are the public ones from web.dev.

| Metric | Meaning | Unit | Good up to | Poor above |
|---|---|---|---|---|
| `lcp` | Largest Contentful Paint: when the main content appeared | ms | 2500 | 4000 |
| `cls` | Cumulative Layout Shift: how much the page jumped around | score | 0.1 | 0.25 |
| `inp` | Interaction to Next Paint: how fast the page reacts to input | ms | 200 | 500 |
| `fcp` | First Contentful Paint: first text or image | ms | 1800 | 3000 |
| `ttfb` | Time To First Byte: how fast the server answered | ms | 800 | 1800 |

## When to use

- You show a vital yourself (a dashboard, a debug panel) and want to colour it or draw the "good / poor" bands.
- You want to alert or log only when a metric crosses a limit.
- To get a rating for a single value, call `rateVital(name, value)` instead of comparing by hand. To read the measured
  values of the current page, use `perf().vital("lcp")`, which already carries its rating.

## How it works

It is a plain object typed `Record<VitalName, [number, number]>`; `rateVital` reads it with `value <= good` for good and
`value <= poor` for needs-improvement, so a value exactly at a limit gets the better rating. Nothing is reactive, and the
performance manager reads the same table, so changing an entry changes every rating made afterwards (the object is not
frozen). Treat it as read-only: copy it if you want different limits.

## Example

```ts
import { THRESHOLDS, rateVital, perf } from "march/managers";

const [good, poor] = THRESHOLDS.lcp; // 2500, 4000
console.log(`LCP is good up to ${good} ms and poor above ${poor} ms`);

rateVital("cls", 0.18); // "needs-improvement"

// A meter that draws the three bands for the page's current LCP
const lcp = perf().vital("lcp"); // reactive; undefined until the browser reports it
const bands = { good: THRESHOLDS.lcp[0], poor: THRESHOLDS.lcp[1], now: lcp?.value };
```

## Common mistakes

- Treating `cls` like milliseconds: it is a unitless score, so 0.1 is the good limit, not 100.
- Mutating the table to "tune" ratings: it is shared by every rating in the app. Use your own copy.
