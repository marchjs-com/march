`relative(dir, path)` returns `path` as seen from the folder `dir`: `relative("/src", "/src/ui/a.ts")` is `"ui/a.ts"`. The
result has no leading slash, so you can `join` it onto another root. It is how `copy` maps a file from one tree into
another.

## When to use

- Showing a path relative to the project root or to a panel's folder.
- Re-rooting: take a path inside one folder and put the same relative part under a different folder
  (`join(newRoot, relative(oldRoot, path))`).
- A path outside `dir` is fine: you get `../` steps (`relative("/src", "/lib/b.ts")` is `"../lib/b.ts"`). Check with
  `isInside` first when you need the path to stay inside `dir`.

## How it works

Both arguments are normalized and split into segments. The segments the two share at the start are dropped; each segment
of `dir` that is left becomes a `..`, followed by what is left of `path`. If they are equal the answer is `""`. If `dir`
is `"/"` the answer is the path without its leading `/`. A path outside `dir` therefore gives `../` steps. No file system
is read.

## Parameters

- `dir` — the base folder.
- `path` — the path to express relative to it.

Returns a `string` with no leading slash (empty for the folder itself).

## Example

```ts
import { relative, join, isInside } from "march/fs";

// re-root two paths from /old to /new (copying the bytes is up to you)
const moved = ["/old/src/a.ts", "/old/src/ui/b.ts"].map((p) => join("/new", relative("/old", p)));
// ["/new/src/a.ts", "/new/src/ui/b.ts"]

relative("/old", "/old");       // ""
relative("/", "/old/src/a.ts"); // "old/src/a.ts"

relative("/old/src", "/old/lib/b.ts"); // "../lib/b.ts" (outside: steps up)

// when the path must stay inside the folder, guard it
const safe = (dir: string, p: string) => (isInside(p, dir) ? relative(dir, p) : null);
safe("/old", "/elsewhere/x");   // null
```

## Common mistakes

- Joining the result of a path outside `dir` onto another root without looking: it starts with `../`, so `join` climbs out
  of that root. Check with `isInside` when that must not happen.
- Swapping the arguments: the folder comes first here (in `isInside` the path comes first).
