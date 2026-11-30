`relative(dir, path)` returns `path` as seen from the folder `dir`: `relative("/src", "/src/ui/a.ts")` is `"ui/a.ts"`. The
result has no leading slash, so you can `join` it onto another root. It is how `copy` maps a file from one tree into
another.

## When to use

- Showing a path relative to the project root or to a panel's folder.
- Re-rooting: take a path inside one folder and put the same relative part under a different folder
  (`join(newRoot, relative(oldRoot, path))`).
- Check with `isInside` first when the path might be outside `dir`.

## How it works

Both arguments are normalized. If they are equal the answer is `""`. If `dir` is `"/"` the answer is the path without
its leading `/`. Otherwise it removes the first `dir.length + 1` characters of `path`. That is all it does: it assumes
`path` is inside `dir`, does **not** check it, and never produces `..` segments. No file system is read.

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

// guard the unchecked case
const safe = (dir: string, p: string) => (isInside(p, dir) ? relative(dir, p) : null);
safe("/old", "/elsewhere/x");   // null
```

## Common mistakes

- Calling it with a path outside `dir`: the result is a meaningless slice of the text, not a `../` path.
- Swapping the arguments: the folder comes first here (in `isInside` the path comes first).
