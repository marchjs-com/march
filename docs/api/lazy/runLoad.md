`runLoad(fn, info)` is the function March itself uses to load a route or a `lazy()` part. It preloads all of the
import's chunks, applies the demo delay if one is set, runs the loader (through the load runner, which is `march/net`
when that is imported), and announces the whole thing to `onLoad` from start to end. It is exported for people building
their own router or lazy-loading component; in app code use `lazy()` or the router instead.

## When to use

- Writing a custom loader component that should behave like `lazy()` (retries, request log, load events): **runLoad**.
- Any ordinary lazy component: **lazy**. Any route: the router.
- A load that is not a code chunk: **trackLoad** or **beginLoad**.

## How it works

1. `preloadChunks(loaderKey(fn))` queues every chunk of the import in parallel (a no-op without a manifest).
2. The key reported in events is `info.key`, or the loader's compiler key, or `""`.
3. If `setLoadDelay` set a delay, it waits that long first.
4. `fn` runs through the runner installed by `setLoadRunner` (with retries and priority), or directly if there is none.
5. The returned promise is wrapped in `trackLoad({ kind: info.kind, key })`, so listeners see `"start"` and `"end"`.

## Parameters

- `fn` — the loader, normally `() => import("./X.tsx")`.
- `info` — `{ kind: "route" | "part", key: string }`. `kind` decides the priority class in `march/net` (routes before
  parts); `key` may be `""` to use the compiler's key.

## Returns

A promise of whatever `fn` resolves to; it rejects if the load fails (after any retries done by the runner).

## Example

```ts
import { runLoad } from "march/lazy";

// load a settings dialog's code as a "part"; it is announced to onLoad and goes through march/net
export function openSettings() {
  return runLoad(() => import("./SettingsDialog.tsx"), { kind: "part", key: "settings-dialog" });
}
```

## Common mistakes

- Wrapping `lazy()` or router loaders in it again: they already go through `runLoad`, so loads would be doubled.
- Passing a function that is not an import and expecting preloading: only compiler-tagged loaders have a key.
