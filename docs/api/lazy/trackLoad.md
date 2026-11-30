`trackLoad(promise, info)` announces a load of your own for as long as a promise is pending, and returns the same
promise. It is how you make a hand-written `fetch`, a database read or any other async job show up in March's global
load events, so one progress bar or "busy" badge can cover everything the app is waiting for.

## When to use

- A load that is exactly one promise: **trackLoad**.
- A load that has no single promise (callbacks, streams, several phases): **beginLoad**.
- March's own loads (routes, `lazy()`, `march/net`, `march/ai`) are already tracked; do not wrap them again.

## How it works

It calls `beginLoad(info)` and attaches handlers to the promise: when it resolves the load ends with `ok: true`, when it
rejects the load ends with `ok: false` and the error. The handlers are attached on the side, so the promise you get back
is the original one: it still rejects if the work fails, and you still handle that error yourself. Listeners registered
with `onLoad` get `"start"` immediately and `"end"` when the promise settles.

## Parameters

- `p` — the promise to follow.
- `info` — optional `{ kind, key, background }` (see `beginLoad`). `kind` defaults to `"fetch"`, `key` to `""`;
  `background: true` keeps it out of the busy count.

## Returns

The same promise `p`, unchanged.

## Example

```ts
import { trackLoad, onLoad } from "march/lazy";

// one global listener, e.g. in main.tsx: show a bar while anything loads
onLoad((e) => document.body.toggleAttribute("data-busy", e.active > 0));

async function downloadReport() {
  // announced as { kind: "file", key: "report" } from start to end
  const res = await trackLoad(fetch("/report.csv"), { kind: "file", key: "report" });
  return res.text();
}
```

## Common mistakes

- Tracking a promise that is created lazily later: call `trackLoad` on the promise that actually starts the work.
- Expecting `trackLoad` to catch errors: it only observes; add your own `catch`.
