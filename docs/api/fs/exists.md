`exists(fs, path)` tells you whether something (a file or a folder) is at a path. It is a one-line check on top of
`fs.stat`, which returns `null` for a missing path instead of throwing.

## When to use

- Deciding whether to create a file, ask before overwriting, or show an "Open" versus "Create" button.
- Checking for a marker such as `/.git` or `/package.json`.
- To also know whether it is a file, its size or etag, call `fs.stat(path)` yourself and keep the result: calling
  `exists` and then `stat` is two reads.

## How it works

`exists` awaits `fs.stat(path)` and returns `true` when the result is not `null`. It does not distinguish files from
folders. Missing paths do not throw; permission problems on a provider (`EACCES`) can still reject. The answer is a
snapshot: another tab or program can create or delete the path a moment later, so for "write only if unchanged" use
`saveChecked` rather than `exists` followed by `writeFile`.

## Parameters

- `fs` — any `FileSystem`.
- `path` — an absolute path.

Returns `Promise<boolean>`.

## Example

```ts
import { memoryFs, exists, writeText } from "march/fs";

const fs = memoryFs({ "/src/app.tsx": "export default () => <p>Hi</p>" });

await exists(fs, "/src/app.tsx"); // true
await exists(fs, "/src");         // true (a folder counts)
await exists(fs, "/nope.txt");    // false

// create a file only if there is none yet
if (!(await exists(fs, "/README.md"))) await writeText(fs, "/README.md", "# New project");
```

## Common mistakes

- Treating it as a lock: between `exists` and the write, something else may create the file.
- Using it to tell files from folders; use `(await fs.stat(path))?.type`.
