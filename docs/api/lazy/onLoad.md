`onLoad(fn)` subscribes to March's global load feed: one `"start"` and one `"end"` event for every network load the
app makes. That includes route and `lazy()` chunks, `march/net` HTTP requests, `fetchJson`, `march/ai` calls, theme
files and anything you announce with `trackLoad` or `beginLoad`. It is the single place to build a top progress bar, a
"saving…" indicator or a load log without touching each feature.

## When to use

- A global busy indicator, a request log, analytics of slow loads: **onLoad**.
- Just "is anything loading right now?" in a listener: **loadsActive**.
- Code outside March (a plain script, devtools): listen to the `march:load` event on `window` instead; it carries the
  same event as `detail`.

## How it works

`fn` joins a set of listeners; the returned function removes it. Each event is a `LoadEvent`: `type` (`"start"` or
`"end"`), `id` (pairs a start with its end), `kind`, `key`, `background`, `active` (loads still running, background
ones not counted) and, on `"end"`, `ok`, `error` and `ms`. If one listener throws, the error is rethrown asynchronously
and the other listeners still run. `onLoad` is not reactive: it is a plain callback feed. To show state in the UI, copy
what you need into a signal.

## Parameters

- `fn` — called with each `LoadEvent`.

## Returns

A function that stops listening. Call it when your component is cleaned up (`onCleanup(off)`).

## Example

```tsx
import { onLoad } from "march/lazy";
import { onCleanup } from "march";

function TopBar() {
  let $busy = false;
  // `active` excludes background loads such as version polls
  const off = onLoad((e) => { $busy = e.active > 0; });
  onCleanup(off);
  return <div class="top-bar" data-busy={$busy} />;
}
```

## Common mistakes

- Never unsubscribing from a component: the listener (and your signal) stays alive after the component is gone.
- Treating a `"start"` as a guarantee of success: check `ok` on the `"end"` event.
