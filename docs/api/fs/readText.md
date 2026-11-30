`readText(fs, path)` reads a file from any `march/fs` file system and returns its content as a string. It is the
everyday way to read source code, JSON or notes: a file system stores bytes, and this helper decodes them as UTF-8.

## When to use

- Reading a text file: `await readText(fs, "/src/app.tsx")`.
- Reading a file that may not exist yet: use `readTextOr`, which returns a fallback instead of throwing.
- Reading binary data (an image, a zip): call `fs.readFile(path)` and keep the `Uint8Array`.
- Writing text back: `writeText(fs, path, text)`.

## How it works

It calls `fs.readFile(path)` and decodes the bytes with a UTF-8 `TextDecoder`. The decoder is lenient: invalid byte
sequences become the replacement character instead of throwing, so reading a binary file as text gives garbage, not an
error. The read happens once; nothing is cached and nothing is watched (use `fs.watch` to hear about changes).

## Parameters

- `fs` — any `FileSystem` (`memoryFs()`, `idbFs()`, `localFs()`, a `mountFs()` and so on).
- `path` — an absolute path such as `"/src/app.tsx"`; it is normalized.

Returns `Promise<string>`. It rejects with an `FsError`: `ENOENT` when the file does not exist, `EISDIR` when the path
is a folder, `EACCES` when the browser denied access.

## Example

```ts
import { memoryFs, readText, writeText, FsError } from "march/fs";

const fs = memoryFs({ "/notes/todo.md": "- ship the docs" });

console.log(await readText(fs, "/notes/todo.md")); // "- ship the docs"

try {
  await readText(fs, "/notes/missing.md");
} catch (e) {
  if (e instanceof FsError && e.code === "ENOENT") console.log("no such note");
  else throw e;
}
```

## Common mistakes

- Forgetting `await`: the function is asynchronous, every `march/fs` read is.
- Reading a large binary file as text; use `readFile`.
- Catching every error as "missing": check `e.code`, because `EACCES` and `EISDIR` mean something else.
