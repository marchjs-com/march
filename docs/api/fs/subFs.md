`subFs` turns one folder of a file system into a file system of its own. Code that works with the view sees that folder
as `/`: `"/src/a.ts"` inside `subFs(fs, "/packages/app")` is really `/packages/app/src/a.ts`. It lets you hand a tool
only the part of the project it should touch, for example one repository inside a project that holds several.

## When to use

- A project folder contains a git repository (or a package) in a subfolder, and `march/git` or your code expects the
  repository at `/`: **subFs(fs, "/repo")**.
- You want a component to see only one folder of a bigger project.
- Combining several file systems into one tree is the opposite job: use `mountFs`.

## How it works

`subFs` returns a new object with the `FileSystem` methods. Each path you pass is joined onto `root` and forwarded to
the original; the original keeps all the data, so writes through the view are visible through the parent. Nothing is
copied.

- `kind` and `caps` are the parent's, so a view of a `localFs` still says `"local"`.
- `readFile` errors are rewritten so that `FsError.path` is the path as the view sees it (`/missing.txt`), not the
  parent's.
- `watch`, if the parent has it, reports only changes inside `root`, with paths made relative to it; when the parent
  has no `watch` the view has none either.
- Paths are normalized (`..` resolved) before they are joined, so `"../x"` cannot climb out of the view.

## Parameters

- `fs` — the file system to look into.
- `root` — an absolute folder path in `fs` (`"/packages/app"`); normalized.

Returns a `FileSystem`.

## Example

```ts
import { idbFs, subFs, writeText, readText } from "march/fs";

const project = idbFs("workspace");
await writeText(project, "/web/package.json", "{}");

// Treat /web as the whole world.
const web = subFs(project, "/web");
console.log(await readText(web, "/package.json")); // "{}"
web.watch?.("/", (changes) => console.log(changes.map((c) => c.path))); // ["/src/main.ts"]
await writeText(web, "/src/main.ts", "export {}"); // really /web/src/main.ts
```

## Common mistakes

- Mixing the view's paths with the parent's. `"/src/a.ts"` names different files in the two.
- Expecting the view to reach outside its root: it cannot name anything above it.
