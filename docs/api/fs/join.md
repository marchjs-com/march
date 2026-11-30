`join` glues path pieces together and returns one clean absolute path. It is how you build the path of a file from a
folder and a name (`join(dir, entry.name)`) without worrying about doubled or missing slashes.

## When to use

- Building a child path from a folder and a name, which is exactly what `walk` and `copy` do internally.
- Resolving a `..` or `.` inside a path you assemble: `join("/src", "../lib", "a.ts")` is `"/lib/a.ts"`.
- To get just the directory of a path, use `dirname`; to express a path relative to a folder, use `relative`.

## How it works

`join(...parts)` concatenates the parts with `/` and passes the result through `normalize`. That means the result always
starts with `/`, has no `.`/`..`/empty parts, and cannot climb above the root. Unlike Node's `path.join` and
`path.resolve`, an absolute later part does **not** restart the path: `join("/a", "/b")` is `"/a/b"`, not `"/b"`.
Nothing is read from or written to any file system.

## Parameters

- `...parts` — any number of strings (folder names, file names, whole sub-paths). With no arguments the result is `"/"`.

Returns the normalized `string`.

## Example

```ts
import { join, memoryFs } from "march/fs";

const fs = memoryFs({ "src/a.ts": "a", "src/b.ts": "b" });

// list a folder and turn its entry names into full paths
const names = (await fs.readdir("/src")).map((e) => join("/src", e.name));
// ["/src/a.ts", "/src/b.ts"] (any order)

join("/src", "../lib", "a.ts"); // "/lib/a.ts"
join("/a", "/b");               // "/a/b"  (not "/b" as in Node)
```

## Common mistakes

- Expecting an absolute argument to override the earlier parts, as in Node: here everything is appended.
- Building paths with template strings (`${dir}/${name}`): a root `dir` of `"/"` gives `"//name"` until normalized.
  `join` handles it.
