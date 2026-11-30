`writeText(fs, path, text)` writes a string to a file as UTF-8, creating the file and any missing parent folders. It is
the counterpart of `readText`, and the one-line way to put text into any `FileSystem` (memory, IndexedDB, a folder on
the disk, a zip) without thinking about bytes.

## When to use

- Saving source code, JSON, markdown or any text: **writeText**.
- Binary data (an image, a zip): call `fs.writeFile(path, bytes)` with a `Uint8Array`.
- Saving a file the person may have edited elsewhere, so you must not overwrite it blindly: `saveChecked`.

## How it works

`writeText` is exactly `fs.writeFile(path, text)`: every provider's `writeFile` accepts a string and encodes it as
UTF-8. It replaces the file if it exists, creates parent folders as needed, and returns a promise that resolves once
the data is stored. A provider that cannot write (read-only) rejects with an `FsError`. Watchers of the file system see
an `add` (new file) or `change` for the path.

## Parameters

- `fs` — the `FileSystem` to write to.
- `path` — an absolute POSIX path (`"/src/app.tsx"`).
- `text` — the content.

Returns `Promise<void>`.

## Example

```ts
import { memoryFs, writeText, readText } from "march/fs";

const fs = memoryFs();
fs.watch?.("/", (changes) => console.log(changes)); // [{ path: "/src/app.tsx", type: "add" }], then "change"
await writeText(fs, "/src/app.tsx", "export default () => <p>Hi</p>"); // /src is created too
await writeText(fs, "/src/app.tsx", "export default () => <p>Hello</p>");
console.log(await readText(fs, "/src/app.tsx"));
```

## Common mistakes

- Using it for binary files: text is encoded as UTF-8, which cannot hold arbitrary bytes.
- Writing a file that a person edits elsewhere without `saveChecked`: the other change is lost without a warning.
- Forgetting `await`: the write has not finished when the call returns.
