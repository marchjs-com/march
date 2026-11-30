`loaderKey(fn)` reads the manifest key the March compiler attached to a loader function. When you write
`() => import("./pages/users.tsx")`, the compiler tags that arrow function with the source path of the import; `loaderKey`
returns that tag so the router and `lazy()` can look the import up in the build manifest and preload all its chunks.

## When to use

- You are writing your own loader-aware code (a custom router, a preloader) and need the key of a loader: **loaderKey**.
- In ordinary app code: never. Pass the loader to `lazy()` or a route and March does it for you.

## Parameters

- `fn` — a loader function, or anything. Non-functions, `null` and `undefined` are tolerated.

## Returns

The key string (for example `"src/pages/users.tsx"`), or `undefined` when the function was not tagged. A function is
untagged when it is not a plain `() => import("./x")` arrow (for example it calls a helper first), or when the code did
not go through the March compiler, which is the case in tests that build functions by hand.

## Example

```ts
import { loaderKey, preloadChunks } from "march/lazy";

const loadUsers = () => import("./pages/users.tsx");

// warm up a page before the user clicks the link; does nothing when the key is unknown
function warm(loader: () => Promise<unknown>) {
  preloadChunks(loaderKey(loader), true); // true = lowest priority (prefetch)
}
warm(loadUsers);
```

## Common mistakes

- Wrapping the import in another function and expecting a key: only the compiler-tagged arrow carries it.
- Treating `undefined` as a failure: the loader still works; it just cannot be preloaded by key.
