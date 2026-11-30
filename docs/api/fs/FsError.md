`FsError` is the error every `march/fs` provider throws when a file operation fails. It carries a Node-style `code`
(`ENOENT`, `EEXIST`, …) and the `path` the failure is about, so your code can react to the reason instead of parsing a
message.

## When to use

- Catching a failed read or write and deciding what to do: show "file not found", offer to overwrite, ask for access.
- Writing your own provider (a `FileSystem` over a server, say): throw `new FsError("ENOENT", path)` so callers and
  `march/git` treat it like the built-in ones.
- For a missing file with a default value, `readTextOr` already handles `ENOENT` for you.

## How it works

`FsError` extends `Error`. Its `name` is `"FsError"`, `code` is one of `FsCode` and `path` is the normalized path. The
default message is `"<code>: <path>"` (`"ENOENT: /a.txt"`); a provider can pass its own message as the third
constructor argument. The codes:

- `ENOENT` — the path does not exist (reading a missing file, listing a missing folder, renaming from nothing).
- `EEXIST` — the target already exists where that is not allowed.
- `EISDIR` — a folder where a file was needed (reading or writing a folder as a file).
- `ENOTDIR` — a file where a folder was needed (listing a file, or a file in the middle of a path).
- `ENOTEMPTY` — removing a non-empty folder without `{ recursive: true }`, or renaming onto one.
- `EACCES` — no permission: the browser denied access to a picked folder, a move into itself, or a browser without the
  needed feature (`pickFolder`, `opfsFs`).
- `EROFS` — the file system is read-only.

`stat` never throws for a missing path (it returns `null`), and `rm` on a missing path is silent.

## Example

```ts
import { FsError, readText, memoryFs } from "march/fs";

const fs = memoryFs();

async function open(path: string): Promise<string | null> {
  try {
    return await readText(fs, path);
  } catch (e) {
    // only our own error type has a code
    if (!(e instanceof FsError)) throw e;
    if (e.code === "ENOENT") return null;           // not there: fine
    if (e.code === "EISDIR") return "(a folder)";   // the path is a folder
    throw e;                                        // EACCES, EROFS … are real problems
  }
}
await open("/missing.txt"); // null
```

## Common mistakes

- Checking `e.message`: it may change; use `e.code`.
- Assuming every error is an `FsError`: a provider can also reject with a browser error (a full disk, a quota error);
  use `instanceof` before reading `code`.
