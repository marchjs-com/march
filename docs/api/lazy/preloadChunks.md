`preloadChunks(key, low)` asks the browser to start downloading every file a dynamic import needs, before the import
runs. It looks the key up in the build manifest (`chunksOf`) and adds the matching `<link rel="modulepreload">` /
`preload` / `prefetch` tags through `preloadFiles`. Because all the files are requested in parallel, the page and its
shared chunks arrive together instead of one after another.

## When to use

- Warming up a page or part the user is likely to open next (on link hover, after the first paint): **preloadChunks**.
- You already have a list of files rather than a key: **preloadFiles**.
- Loading and running the component itself: `lazy(...).preload()` or the router; they call this for you.

## Parameters

- `key` — the manifest key (source path of the dynamic import; see `loaderKey`). `undefined` and `null` are accepted.
- `low` — `false` (default): needed soon, use `modulepreload` / `preload` (normal priority). `true`: speculative, use
  `prefetch` (lowest priority, never competes with what the page needs now). Default `false`.

## Returns

`true` when the key is in the manifest and its files were queued; `false` when the key is empty or unknown (no
manifest, as in development). Files already requested are not added twice.

## Example

```tsx
import { loaderKey, preloadChunks } from "march/lazy";

const loadSettings = () => import("./pages/settings.tsx");

function SettingsLink() {
  // on hover the user is likely to click: fetch the page's chunks at normal priority
  return <a href="/settings" on:pointerenter={() => preloadChunks(loaderKey(loadSettings))}>Settings</a>;
}
```

## Common mistakes

- Ignoring the `false` result when you rely on it: in development there is no manifest and nothing is preloaded.
- Preloading large pages with `low = false` for every visible link: use `low = true` for guesses.
