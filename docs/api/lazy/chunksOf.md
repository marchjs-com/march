`chunksOf(key)` answers "which files does this dynamic import need?" using the manifest that `march build` writes into
`index.html`. The manifest maps the source file of every `import()` (its key, for example `src/pages/users.tsx`) to the
list of built chunks that import pulls in: its own JavaScript, the shared chunks it depends on and its CSS. March uses
the answer to download all of them at once instead of discovering them one import at a time (a "waterfall"). It is a
building block for the router and `lazy()`; in app code you rarely need it directly.

## When to use

- Inspecting what a route or lazy part will download (debugging, a build report, a custom preloader): **chunksOf**.
- Actually preloading those files: **preloadChunks** (by key) or **preloadFiles** (by list).

## Parameters

- `key` — the manifest key: the source path of the dynamic import. The compiler attaches it to loaders written as
  `() => import("./pages/users.tsx")`; `loaderKey(fn)` reads it back.

## Returns

A readonly array of file paths (relative to the app root, for example `"assets/chunks/users-H.js"`), or `null` when
there is no manifest (development, no `#march-manifest` block) or the key is not in it. The manifest is read once, on
first use, from `<script type="application/json" id="march-manifest">`; use `setPreloadManifest` to replace it.

## Example

```ts
import { chunksOf, loaderKey } from "march/lazy";

const loadUsers = () => import("./pages/users.tsx");

// in a production build this prints e.g. ["assets/chunks/users-H.js", "assets/chunks/table-H.css"]
console.log(chunksOf(loaderKey(loadUsers) ?? "src/pages/users.tsx"));
```

## Common mistakes

- Treating `null` as an error: it simply means "unknown", which is normal in development.
- Using the built file name as the key: the key is the **source** path.
