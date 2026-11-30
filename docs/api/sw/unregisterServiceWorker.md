`unregisterServiceWorker()` turns the offline cache off and cleans up after it: it unregisters the worker that
`registerServiceWorker` registered and deletes the caches March created. Use it for a "clear offline data" setting, to
fix a visitor stuck on stale files, or when your app signs a user out and must not keep their cached pages.

## When to use

- A settings button "Clear offline data", a sign-out routine, a support tool: **unregisterServiceWorker**.
- Only wanting to move to a newer version: **applyUpdate**; the cache stays.

## How it works

1. Unregisters the registration kept from `registerServiceWorker` (if this page session registered one; nothing
   happens to a worker registered earlier in a previous page session until you register again in this one).
2. Lists the browser's Cache Storage and deletes every cache whose name starts with `march-`. Other caches of your own
   are left alone.
3. Sets `swState` to `"off"`.

The page already loaded keeps running; the next load goes straight to the network. Call `registerServiceWorker()`
again to switch it back on.

## Returns

A promise that resolves when the worker is unregistered and the caches are deleted.

## Example

```tsx
import { unregisterServiceWorker } from "march/sw";
import { Button, toast } from "march/ui";

function OfflineSettings() {
  let $busy = false;
  const clear = async () => {
    $busy = true;
    try {
      await unregisterServiceWorker();
      toast("Offline data removed");
    } finally {
      $busy = false;
    }
  };
  return <Button loading={$busy} on:click={clear}>Clear offline data</Button>;
}
```

## Common mistakes

- Expecting it to remove a worker you never registered in this page session: it only knows the registration made by
  `registerServiceWorker`.
- Expecting the open page to change: only later loads are affected.
