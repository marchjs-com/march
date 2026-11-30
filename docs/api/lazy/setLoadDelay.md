`setLoadDelay(ms)` adds an artificial pause before every `lazy()` component and route chunk loads. It exists for demos
and testing: with a delay of 1500 you can see the skeletons, the progress line and the fade-in exactly as a visitor on a
slow 3G connection would, on your fast development machine. It affects only loads that go through `runLoad`
(`lazy()` and routes), not `fetch` or `march/net` calls you make yourself.

## When to use

- Previewing or testing placeholders, `height` reservations and loading states: **setLoadDelay**.
- Simulating a slow network more completely (bandwidth, failures): the network throttle tools; this is only a delay.
- Never in production code paths.

## Parameters

- `ms` — milliseconds to wait before each such load. It is truncated to an integer and negative values become `0`.
  `0` turns the delay off.

## Returns

Nothing. Read the current value with `loadDelay()`. The setting is global and applies to loads that start afterwards;
loads already waiting are not changed.

## Example

```ts
import { setLoadDelay, lazy } from "march/lazy";

// in a dev-only playground: make every lazy part take 2 s so the skeleton can be designed
if (import.meta.env?.DEV) setLoadDelay(2000);

const Chart = lazy(() => import("./Chart.tsx"), { placeholder: "chart", height: "16rem" });
```

## Common mistakes

- Leaving it set after a demo: every lazy part and route stays slow until you call `setLoadDelay(0)`.
- Expecting it to slow a cached chunk less: the delay is added to every load, cached or not.
