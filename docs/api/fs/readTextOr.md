`readTextOr(fs, path, fallback = "")` reads a text file like `readText`, but returns `fallback` when the file does not
exist. It is made for optional files: a `.gitignore`, a settings file, a draft that may not have been saved yet.

## When to use

- A file whose absence is normal: `await readTextOr(fs, "/.gitignore")` gives `""` for a project without one.
- Loading saved settings with a default: `JSON.parse(await readTextOr(fs, "/settings.json", "{}"))`.
- When a missing file is a real error, use `readText` so the problem is not hidden.

## How it works

It calls `readText` and catches one case only: an `FsError` with code `ENOENT` returns the fallback. Every other
failure is rethrown, so a folder where you expected a file (`EISDIR`), denied permission (`EACCES`) or a broken provider
still shows up. The fallback is returned as given; nothing is written to the file system.

## Parameters

- `fs` — any `FileSystem`.
- `path` — the absolute path to read.
- `fallback` — what to return when the file is missing. Default `""`.

Returns `Promise<string>`.

## Example

```ts
import { idbFs, readTextOr, writeText, gitignore, walk } from "march/fs";

const fs = idbFs("my-project");
await fs.ready;

// the project may have no .gitignore: "" simply ignores nothing
const ignore = gitignore(await readTextOr(fs, "/.gitignore"));
for await (const f of walk(fs, "/", { ignore })) console.log(f.path);

// settings with a default, written back on change
const settings = JSON.parse(await readTextOr(fs, "/settings.json", "{}"));
settings.theme ??= "dark";
await writeText(fs, "/settings.json", JSON.stringify(settings, null, 2));
```

## Common mistakes

- Expecting the fallback for any error: only a missing file (`ENOENT`) is swallowed.
- Using a non-string fallback; the type is `string`, parse the result yourself.
- Using it to test whether a file exists: a file that really contains the fallback looks the same. Use `exists`.
