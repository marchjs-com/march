`preloadFiles(files, low)` adds `<link>` tags to the document head so the browser downloads the given files early. It is
the primitive under `preloadChunks`: use it when you have file paths (from `chunksOf`, or your own list) rather than a
manifest key. JavaScript gets `rel="modulepreload"` (downloaded, parsed and cached as a module), CSS gets
`rel="preload" as="style"`, and speculative downloads get `rel="prefetch"`.

## When to use

- A list of built files you want warmed up: **preloadFiles**.
- You have a manifest key: **preloadChunks**, which looks the files up first.

## How it works

Each file is added once: a path already requested is skipped (a prefetch is tracked separately, so a file prefetched
earlier can still be requested normally later). Relative paths are resolved against the app's base URL taken from
`appBaseUrl()`, whatever route the page shows. A file counts as CSS when its name ends in `.css`, optionally followed by a
`?v=` query. Every tag gets the `data-march-preload` attribute so you can find them. It does nothing without a
`document` (server rendering, workers).

## Parameters

- `files` — paths of built files, relative to the app root.
- `low` — `true` uses `prefetch` for everything (lowest priority, for guesses); default `false`.

## Returns

Nothing (`void`).

## Example

```ts
import { chunksOf, preloadFiles } from "march/lazy";

// after the dashboard has painted, prefetch the files of the report page quietly
const files = chunksOf("src/pages/report.tsx");
if (files) preloadFiles(files, true);
```

## Common mistakes

- Passing source paths (`src/pages/report.tsx`): it needs built file names; use `chunksOf` to translate.
- Preloading files the page never uses: the browser warns in the console and the download is wasted.
