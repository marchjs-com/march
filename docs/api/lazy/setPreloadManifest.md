`setPreloadManifest(manifest, base)` replaces the build manifest that March uses to preload chunks. Normally March reads
it once from the `<script type="application/json" id="march-manifest">` block that `march build` puts in `index.html`.
Use this function when there is no such block: in tests, in a custom server that serves the manifest from somewhere
else, or in a shell that wants to load another app's chunks.

## When to use

- Unit tests of preloading or routes with a hand-written manifest: **setPreloadManifest**.
- A server that delivers the manifest as JSON instead of inlining it: **setPreloadManifest** with the parsed object.
- A normal `march build` app: never; the inlined block is read automatically.

## Parameters

- `m` — a manifest `{ "<source key>": ["<built file>", …] }`, or `null` for "no manifest" (nothing is preloaded). Keys
  are the source paths of dynamic imports, values the files each needs (JS first, then shared chunks and CSS).
- `base` — optional absolute URL that the file paths are resolved against. Without it, paths are relative to the
  app's base (`appBaseUrl()`).

## Returns

Nothing. It also forgets which files were already requested or prefetched, so the next preload starts clean (this makes
it safe to call between tests).

## Example

```ts
import { setPreloadManifest, preloadChunks } from "march/lazy";

// in a test: pretend the build produced this manifest
setPreloadManifest({
  "src/pages/users.tsx": ["assets/chunks/users-H.js", "assets/chunks/table-H.css"],
}, "https://app.example.com/");

preloadChunks("src/pages/users.tsx"); // adds a modulepreload and a style preload link
```

## Common mistakes

- Passing a manifest keyed by built names: keys are source paths, values are built files.
- Calling it after the first preload and expecting old links to disappear: links already in `<head>` stay.
