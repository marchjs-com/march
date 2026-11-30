`basename` returns the last part of a path, the name of the file or folder: `"/src/a.ts"` gives `"a.ts"`. The root has
no name, so `basename("/")` is the empty string.

## When to use

- Showing a file's name in a tab, a tree row or a title.
- Copying into another folder under the same name: `join(targetDir, basename(path))`.
- For the folder part use `dirname`; for only the extension use `extname`.

## How it works

The path is normalized (so a trailing slash does not matter: `"/src/"` gives `"src"`) and the text after the last `/` is
returned. It reads nothing from a file system and does not know whether the path exists or is a file or a folder. Unlike
Node's `path.basename`, there is no second argument to strip an extension; cut it yourself with `extname`.

## Parameters

- `path` — any path string. Returns a `string` (empty for the root).

## Example

```ts
import { basename, extname, join, memoryFs } from "march/fs";

const fs = memoryFs({ "/docs/readme.md": "# Hi" });

// copy a file into another folder under its own name
const from = "/docs/readme.md";
await fs.writeFile(join("/backup", basename(from)), await fs.readFile(from)); // /backup/readme.md

// the name without its extension
const stem = (p: string) => basename(p).slice(0, basename(p).length - extname(p).length);
stem("/src/app.test.ts"); // "app.test"
basename("/");            // ""
```

## Common mistakes

- Treating the empty result for `"/"` as an error; check for it when the path may be the root.
- Looking for a second `suffix` argument as in Node: it does not exist.
