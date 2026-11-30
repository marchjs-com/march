`rateVital(name, value)` turns a raw Web Vitals measurement into a verdict: `"good"`, `"needs-improvement"` or `"poor"`,
using Google's published thresholds. The performance manager calls it for every vital it records; call it yourself when
you have numbers from somewhere else (a lab test, a server log, a third-party library) and want the same rating.

## When to use

- Colouring or labelling a number you already have: a green LCP badge, a red CLS warning.
- For the live values of this page, you do not need it: `perf().vital("lcp")` already carries `rating`.

## Parameters

- `name`: `"lcp"`, `"cls"`, `"inp"`, `"fcp"` or `"ttfb"`.
- `value`: milliseconds for every vital except `cls`, which is a unitless layout-shift score.

## Returns

A `Rating`. A value at or below the first limit is `"good"`, above that and at or below the second is
`"needs-improvement"`, anything higher is `"poor"`. The limits (the `THRESHOLDS` export, `[good, poor]`):

| Vital | good up to | poor above |
|---|---|---|
| `lcp` (largest contentful paint) | 2500 | 4000 |
| `cls` (cumulative layout shift) | 0.1 | 0.25 |
| `inp` (interaction to next paint) | 200 | 500 |
| `fcp` (first contentful paint) | 1800 | 3000 |
| `ttfb` (time to first byte) | 800 | 1800 |

## Example

```ts
import { rateVital } from "march/managers";

rateVital("lcp", 2100);  // "good"
rateVital("lcp", 3200);  // "needs-improvement"
rateVital("cls", 0.31);  // "poor"

// Rate numbers coming from a lab run
const report = { lcp: 2650, inp: 120 };
const verdicts = Object.entries(report).map(([n, v]) => [n, rateVital(n as "lcp" | "inp", v)]);
```

## Common mistakes

- Passing seconds: LCP, FCP, INP and TTFB are in milliseconds.
- Passing a CLS percentage: it is a score like `0.08`.
