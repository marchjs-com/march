`applyUpdate()` switches the app to the new version that the service worker has downloaded and is holding back. When a
new build is deployed, the browser installs the new worker in the background but keeps the page on the old version, so
a visitor is never switched mid-task. `registerServiceWorker`'s `onUpdate` callback tells you a new version is waiting;
`applyUpdate()` is what your "Reload" button calls to take it.

## When to use

- A toast, banner or settings button that says "a new version is ready": **applyUpdate** as the click handler.
- You want to know if there is something to apply: read **swState** (`"update"`) or use `onUpdate`.

## How it works

It looks for the waiting worker of the registration made by `registerServiceWorker`. If there is none (not registered,
or nothing waiting) it does nothing. Otherwise it sets a flag and posts the message `"march:skip-waiting"` to that
worker, which activates immediately. When the browser reports that the page has a new controller, March reloads the page
once, so the visitor continues on the new version. Unsaved state is lost in that reload: save drafts first, or only
offer the button when it is safe.

## Returns

Nothing. The effect is the reload that follows a moment later.

## Example

```tsx
import { applyUpdate, swState } from "march/sw";
import { Button } from "march/ui";

function UpdateBanner() {
  // shown only while a new version waits (swState is a signal)
  return (
    <If when={() => swState() === "update"}>
      {() => <Button variant="primary" on:click={applyUpdate}>Update and reload</Button>}
    </If>
  );
}
```

## Common mistakes

- Calling it when nothing is waiting: it is a silent no-op, so check `swState() === "update"` first.
- Calling it while the user is in the middle of a form: the page reloads.
