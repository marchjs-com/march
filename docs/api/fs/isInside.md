`isInside(path, dir)` answers whether `path` is `dir` itself or somewhere below it. It compares whole path parts, so
`"/srcx/a.ts"` is not inside `"/src"` even though the text starts the same.

## When to use

- Guarding an operation to a folder: refuse to delete or write anything outside the project root.
- Deciding whether a change reported by a watcher concerns the folder a panel shows.
- Before `relative(dir, path)`, when the result must not start with `../` (a path outside `dir` gives `../` steps).

## How it works

Both arguments are normalized, then the answer is `true` when `dir` is `"/"` (everything is inside the root), when the
two are equal, or when `path` starts with `dir + "/"`. The trailing `/` is what keeps `"/srcx"` out of `"/src"`. Nothing
touches a file system: it is pure text comparison, so symlinks and case are not considered (`"/Src"` is not inside
`"/src"`).

## Parameters

- `path` — the path to test.
- `dir` — the folder. The folder itself counts as inside.

Returns `boolean`.

## Example

```ts
import { isInside, relative, memoryFs } from "march/fs";

const fs = memoryFs({ "/proj/src/a.ts": "a", "/other/b.ts": "b" });
const ROOT = "/proj";

// delete only inside the project
async function removeInProject(path: string): Promise<void> {
  if (!isInside(path, ROOT)) throw new Error("outside the project: " + path);
  await fs.rm(path, { recursive: true });
}

isInside("/proj/src/a.ts", ROOT);      // true
isInside("/proj", ROOT);               // true (the folder itself)
isInside("/projects/x", ROOT);         // false (different folder, same prefix)
isInside("/proj/../other/b.ts", ROOT); // false (normalized to /other/b.ts)
relative(ROOT, "/proj/src/a.ts");      // "src/a.ts"
```

## Common mistakes

- Using `path.startsWith(dir)` instead: it wrongly accepts `"/projects"` for `"/proj"`.
- Swapping the arguments: the path to test comes first, then the folder.
