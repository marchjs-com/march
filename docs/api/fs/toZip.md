`toZip` packs a folder of any `FileSystem` into a zip file and returns its bytes. Use it for "Download project",
"Export", sharing a project, or a backup: the result is a normal `.zip` that opens everywhere and that `zipFs` can read
back.

## When to use

- Letting the person download a project: **toZip**, then wrap the bytes in a `Blob` and save them.
- Reading a zip: `zipFs` (the opposite direction).
- Copying between file systems: `copy`; no zip needed.

## How it works

`toZip` walks `dir` with `walk` and writes one zip entry per **file** and one per **folder** (named with a trailing
`/`, like `src/`), so an empty folder is in the archive and `zipFs` reads it back as a folder. Each file is read in full,
then compressed with deflate when the browser has `CompressionStream` and the file is larger than 64 bytes, and the
compressed form is smaller than the original; otherwise it is stored as is. Names are UTF-8. Everything is built in
memory and returned as one `Uint8Array`, so very large projects need memory for both the files and the archive.

Entry names are relative to `dir`: `toZip(fs, "/web")` stores `/web/src/a.ts` as `src/a.ts`.

## Parameters

- `fs` — the `FileSystem` to read.
- `dir` — the folder to pack. Default `"/"`.
- `options.ignore` — `(path, isDir) => boolean` as in `walk`: skipped paths (and the contents of skipped folders) are
  left out. Pass `gitignore(text)` to leave out what the project's `.gitignore` lists.
- `options.folder` — a top-level folder name to put everything under (`"my-app"` gives `my-app/src/a.ts`). People
  who unzip then get one tidy folder instead of loose files.

Returns `Promise<Uint8Array>`.

## Example

```ts
import { idbFs, toZip, readText, gitignore } from "march/fs";

const fs = idbFs("my-project");

// Called from a "Download" button.
export async function download() {
  const skip = gitignore(await readText(fs, "/.gitignore").catch(() => ""));
  const bytes = await toZip(fs, "/", { ignore: (p, d) => p === "/.git" || skip(p, d), folder: "my-project" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" }));
  a.download = "my-project.zip";
  a.click();
  URL.revokeObjectURL(a.href);
}
```

## Common mistakes

- Leaving out `ignore` for a folder you do not want: an ignored folder is skipped with its contents, but a folder that is
  not ignored is written even when it is empty.
- Packing `node_modules` and `.git` by forgetting `ignore`.
- Not revoking the object URL after the download starts, which keeps the whole archive in memory.
