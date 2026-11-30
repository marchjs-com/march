`registerServiceWorker(options)` turns on March's offline cache. A service worker is a script the browser runs in the
background, separate from the page; it can answer requests from a cache when the network is slow or gone. You switch the
feature on with `sw: true` in `march.config.js` (the build then writes `sw.js`) and call this function once at startup
to register that file. After the first visit, built chunks load from the cache instead of the network, and the app can
open offline.

## When to use

- An app that should open quickly on repeat visits or work with a bad connection: **registerServiceWorker**.
- Telling the user a new version is waiting: pass `onUpdate`, and call `applyUpdate()` from your "Reload" button.
- Removing the cache (a "clear offline data" setting): **unregisterServiceWorker**.
- Reading the state in the UI: **swState**.

## How it works

The worker caches each chunk the first time it arrives (cache-first; built names contain a hash and never change),
serves pages network-first with an offline fallback, and deletes old versions' caches when a new version activates.

- Without service-worker support, or on a page that is not `http:` / `https:` (for example `file://`), nothing happens:
  `swState` becomes `"unsupported"` and the promise resolves `null`.
- Otherwise `swState` goes `"installing"` then `"ready"`. When a new version has installed and an older one still
  controls the page, `swState` becomes `"update"` and `onUpdate` is called; the page keeps running the old version until
  you call `applyUpdate()`.
- Under a strict CSP with `require-trusted-types-for 'script'`, the URL must come from a Trusted Types policy. March
  creates one named `march-sw` (same-origin `.js` URLs only); the CSP must list it: `trusted-types march-sw`. If it is
  not allowed, `swState` becomes `"blocked"`. Any other failure gives `"error"`. The function never throws.
- The CSP also needs `worker-src 'self'` (or `script-src 'self'`).

## Parameters

- `options.url` — location of the worker, relative to the page. Default `"sw.js"`, next to `index.html`.
- `options.onUpdate` — `(registration) => void`, called when a new version is waiting.
- `options.onReady` — `(registration) => void`, called once the worker controls the page (on a first visit: after it
  has activated).

## Returns

A promise of the `ServiceWorkerRegistration`, or `null` when unsupported, blocked or failed.

## Example

```tsx
import { registerServiceWorker, applyUpdate, swState } from "march/sw";
import { toast } from "march/ui";

// once, in main.tsx
void registerServiceWorker({
  onUpdate: () => toast("A new version is ready", { action: { label: "Reload", onClick: applyUpdate } }),
});

// anywhere: show the state
const Badge = () => <span>{() => swState() === "ready" ? "Available offline" : ""}</span>;
```

## Common mistakes

- Calling it without `sw: true` in the config: there is no `sw.js`, so registration fails and `swState` is `"error"`.
- A CSP with Trusted Types but without `march-sw`: the state is `"blocked"`; add the policy name.
- Expecting updates to apply by themselves: the old version stays until `applyUpdate()` is called.
