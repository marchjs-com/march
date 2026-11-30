`swState` is a signal that tells you what the offline cache (service worker) is doing right now. Read it as
`swState()` inside JSX or a computed value and the UI updates by itself when the state changes, so you can show an
"Available offline" badge, an "Update available" banner or a warning without wiring any callback.

## When to use

- Showing the worker's state in the UI: **swState**.
- Reacting once to a new version or readiness: the `onUpdate` / `onReady` callbacks of `registerServiceWorker`.

## Values

- `"off"` — the initial value: nothing registered yet, or `unregisterServiceWorker()` has run.
- `"unsupported"` — the browser has no service workers, or the page is not served over `http:` / `https:`.
- `"installing"` — registration started; the worker is being downloaded and installed.
- `"ready"` — the worker controls the page (chunks and pages are cached; the app can open offline).
- `"update"` — a new version has installed and waits; call `applyUpdate()` to switch. It stays `"update"` even after the
  worker becomes ready.
- `"blocked"` — a CSP with Trusted Types refused the registration; allow the policy with `trusted-types march-sw`.
- `"error"` — registration failed for another reason (for example `sw.js` is missing because `sw: true` is not set).

## How it works

It is an ordinary March signal exported from `march/sw`; only `registerServiceWorker`, `unregisterServiceWorker`
and the update flow write to it. Do not set it yourself.

## Example

```tsx
import { swState } from "march/sw";

function OfflineStatus() {
  const label = () => {
    switch (swState()) {
      case "ready": return "Available offline";
      case "update": return "Update available";
      case "blocked": return "Offline mode blocked by the site policy";
      default: return "";
    }
  };
  return <span class="muted">{label}</span>;
}
```

## Common mistakes

- Reading `swState` without calling it: the value is `swState()`.
- Treating `"off"` as a failure: it is simply "not started". Call `registerServiceWorker()` first.
