`disposePerf()` shuts the performance manager down. The manager reads Core Web Vitals (LCP, CLS, INP, FCP, TTFB), user
timing measures and long tasks through the browser's `PerformanceObserver`. `disposePerf()` stops those observers and
forgets what was collected. It returns nothing.

## When to use

- Stopping measurement when it is no longer useful (a heavy admin screen, a user who opted out of analytics).
- Test clean-up, so reporters from one test do not receive the next test's measurements.
- Changing `keep` or `prefix`: **configurePerf** disposes for you.

## How it works

It disconnects every `PerformanceObserver` and clears the `onReport` callbacks. The vitals, `measures()` list and long-task
count lived in the instance and are gone. The browser keeps its own buffered entries, so a new instance created by
the next `perf()` call observes with `buffered: true` and **recomputes** LCP, FCP, CLS, INP (only what the browser still
holds) and TTFB; measures taken with `mark` and `measure` are not restored in the list. Reporters registered with
`onReport` are not carried over, so register again.

## Example

```ts
import { perf, disposePerf } from "march/managers";

const stop = perf().onReport((m) => navigator.sendBeacon("/vitals", JSON.stringify(m)));
await perf().time("load users", () => fetch("/api/users"));

disposePerf();                      // observers disconnected, reporter removed

perf().onReport((m) => console.log(m));   // the new instance replays the vitals it can rebuild
```

## Common mistakes

- Expecting the reporter to keep sending after a dispose: re-register it.
- Using dispose to clear `measures()`: there is no clear method; disposing is the way to start from an empty list.
