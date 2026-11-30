`prefetchCommon()` quietly downloads the shared "common" chunk of the app. When `march build` splits an app into
chunks, small pieces of code that many pages use are gathered into one common chunk (manifest key `march:common`).
Fetching it at the lowest priority while the browser is idle means the next page the user opens finds it already cached.
The router calls this once the first page is shown; you normally do not.

## When to use

- You write a custom router or shell and want the same "warm the shared code when idle" behaviour: **prefetchCommon**
  (inside a `whenIdle` callback).
- Prefetching one specific page: **preloadChunks** with `low = true`.

## How it works

It checks `saveData()` first: if the visitor asked to save data or is on a 2G-class connection, nothing is
downloaded. Otherwise it calls `preloadChunks("march:common", true)`, which adds a `<link rel="prefetch">` for each file.
Without a build manifest (development) there is nothing to fetch.

## Returns

`true` when the common chunk's files were queued; `false` when data saving is on or the manifest has no common chunk.

## Example

```ts
import { prefetchCommon, whenIdle } from "march/lazy";

// in a custom shell: after the first page is on screen, quietly fetch the shared code
whenIdle(() => { prefetchCommon(); });
```

## Common mistakes

- Calling it before the first page is ready: it is speculative and should come after what the page needs now.
- Reading `false` as an error: it is the normal answer on slow or data-saving connections and in development.
