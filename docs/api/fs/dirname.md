`dirname` returns the folder a path lives in: `"/src/a.ts"` gives `"/src"`. It is the counterpart of Node's
`path.dirname`, working on the normalized absolute paths of `march/fs`.

## When to use

- Finding the folder to create or list before writing a file, or to show a breadcrumb.
- Walking up a tree one level at a time, for example looking for a `/.gitignore` or `/package.json` in each parent.
- For the file's own name use `basename`; to put a folder and a name together use `join`.

## How it works

The path is normalized first, then everything from the last `/` onwards is cut off. A file in the root, and the root
itself, both give `"/"`, so a loop that climbs with `dirname` always ends at `"/"`. Nothing is read from a file system:
it does not matter whether the path exists or whether it names a file or a folder (`dirname("/src/lib")` is `"/src"`
either way).

## Parameters

- `path` — any path string (a relative input is read from the root, a backslash counts as `/`). Returns a normalized
  `string`.

## Example

```ts
import { dirname, join, memoryFs } from "march/fs";

const fs = memoryFs({ "/package.json": "{}", "/src/ui/Button.tsx": "export {}" });

// climb from a file to the nearest folder that holds package.json
async function projectRoot(path: string): Promise<string | null> {
  for (let dir = dirname(path); ; dir = dirname(dir)) {
    if (await fs.stat(join(dir, "package.json"))) return dir;
    if (dir === "/") return null; // dirname("/") is "/": stop here
  }
}
await projectRoot("/src/ui/Button.tsx"); // "/"
```

## Common mistakes

- Looping on `dirname` until it returns an empty string: it never does, stop when the result is `"/"`.
- Expecting `dirname("/")` to be the parent of the root; the root has no parent and returns itself.
