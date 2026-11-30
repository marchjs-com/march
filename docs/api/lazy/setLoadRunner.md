`setLoadRunner(runner)` decides who actually runs the loaders of routes and `lazy()` parts. By default `runLoad` calls the
loader directly. `march/net` installs itself as the runner when it is imported, so chunk loads get a priority (routes
before parts), automatic retries and an entry in the request log, like any other request. Replace the runner to wrap
loads in your own policy, or pass `null` to go back to direct calls.

## When to use

- Routing chunk loads through your own queue, throttle or logger (for example a network simulator): **setLoadRunner**.
- Using a different `Net` instance for loads: `routeLoads(net)` from `march/net`, which calls this for you.
- Ordinary apps: nothing to do; importing `march/net` is enough.

## Parameters

- `r` — `<T>(fn: () => Promise<T>, info: { kind: "route" | "part"; key: string }) => Promise<T>`, or `null`. It receives
  the loader and what it loads, and must return the loader's promise (it may delay or retry the call). `info.key` is
  the manifest key, or `""` when unknown.

## Returns

Nothing. The runner is global and used by all later `runLoad` calls; announcements to `onLoad` still happen around it.

## Example

```ts
import { setLoadRunner } from "march/lazy";

// log how long each chunk takes, then run it as usual
setLoadRunner(async (fn, info) => {
  const t0 = performance.now();
  try {
    return await fn();
  } finally {
    console.log(`${info.kind} ${info.key}: ${Math.round(performance.now() - t0)} ms`);
  }
});
```

## Common mistakes

- Not returning (or awaiting) the loader's promise: `lazy()` and the router would never see the module.
- Replacing the runner and being surprised that `march/net` retries and priorities stop applying; it was that runner.
