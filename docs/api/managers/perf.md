`perf()` returns the performance manager's instance. It watches the browser for how fast and how smooth your page is, and
gives you the answers as reactive values: the Core Web Vitals (LCP, CLS, INP) plus FCP and TTFB, each with a rating;
user-timing marks and measures; a stopwatch for functions (`time`); and a count of long tasks that blocked the main
thread. Everything comes from the browser's own `PerformanceObserver`; March only wraps it.

## When to use

- Showing or reporting real-user speed: send vitals to analytics with `onReport`.
- Measuring how long a flow takes: `mark` / `measure`, or `time("load users", () => ...)` around a function.
- Finding jank: `longTasks()`.
- Rating a number you already have: `rateVital`.

## How it works

The observers start when the instance is first created and use buffered entries, so values that happened before the first
`perf()` call (LCP, FCP, layout shifts) are still seen. Browsers that do not support an entry type simply never report it;
`supported()` lists what this browser can measure.

- LCP is the last largest-paint candidate; CLS is the largest 'session window' of layout shifts (shifts less than 1 s
  apart, window at most 5 s, shifts right after user input ignored); INP is the slowest interaction seen so far (events
  over 40 ms are observed); TTFB comes from the navigation entry.
- `vital(name)` is reactive and is `undefined` until measured. Each `Vital` is `{ name, value, rating }`; values are
  rounded (CLS to 3 decimals).
- `mark(name)` writes a mark on the browser timeline named `prefix + name` (prefix `"m:"` by default).
  `measure(name, from?, to?)` records the time from mark `from` (default: navigation start) to mark `to` (default: now),
  adds it to `measures()` and returns the milliseconds.
- `time(name, fn)` runs `fn`, records its duration (also for async functions, and when it throws or rejects, with
  `ok: false`) and returns `fn`'s result unchanged.
- `measures()` keeps the newest `keep` (50) entries, newest first. `longTasks()` counts tasks over 50 ms.
- `onReport(fn)` is called for every vital update and every measure, and immediately with the vitals known already.
  It returns `off`.

## Example

```ts
import { perf, onManager } from "march/managers";

const p = perf();

// Send vitals and measures to the server (also the ones captured before this line).
p.onReport((m) => navigator.sendBeacon("/rum", JSON.stringify(m)));

async function openInbox() {
  const users = await p.time("load users", () => fetch("/api/users").then((r) => r.json()));
  p.mark("inbox:rendered");
  p.measure("inbox open", "inbox:rendered"); // time since that mark
  return users;
}

// In a component: p.vital("lcp")?.rating  // "good" | "needs-improvement" | "poor" (reactive)
```

## Common mistakes

- Reading `vital("inp")` and expecting a number at load: INP exists only after the user interacted.
- Passing a full name with the prefix (`"m:start"`) to `measure`: the prefix is added for you.
- Forgetting that `measure()` of a mark that does not exist records `0`.
