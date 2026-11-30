`saveChecked` writes a file only if nobody else changed it since you read it. Editors read a file, let the person work
on it for minutes, and then save. If another tab, a `git checkout` or a desktop editor changed the file in the
meantime, a plain `writeFile` silently throws that change away. `saveChecked` notices and gives the other version back
instead, so you can ask what to do.

## When to use

- Saving an editor buffer, a settings file or any file that something else may also write: **saveChecked**.
- Writing a file you own completely (a generated build output, a cache): `writeText` or `fs.writeFile`; there is
  nobody to conflict with.

## How it works

Every file has an *etag*: a string that changes whenever its content changes (the provider's own, or made from the
modified time and size; `etag(stat)` computes it). When you read a file, also keep its etag
(`etag(await fs.stat(path))`). To save, give that etag back. `saveChecked` stats the file now and compares:

- Equal: it writes, and returns `{ ok: true, etag }` with the **new** etag. Keep it for the next save.
- Different: it writes nothing and returns `{ ok: false, theirs, etag }`. `theirs` holds the file's current bytes, or
  `null` when it was deleted, and `etag` is its current etag.

There is a tiny window between the check and the write (it is not an atomic compare-and-set), which is fine for
people-speed saves but not for locking between programs.

## Parameters

- `fs` — any `FileSystem`.
- `path` — the file's absolute path.
- `data` — the new content, bytes or a string (UTF-8).
- `etag` — the etag you got when you read the file. `undefined` means "this file must not exist yet": the save
  conflicts if it exists now. That is how you create a new file safely.

## Example

```ts
import { idbFs, saveChecked, etag } from "march/fs";

const fs = idbFs("notes");
let base = etag(await fs.stat("/todo.md")); // remember the version we opened

export async function save(next: string) {
  const r = await saveChecked(fs, "/todo.md", next, base);
  if (r.ok) { base = r.etag; return "saved"; }
  // Someone changed the file: show both versions and let the person choose.
  if (r.theirs === null) return "deleted elsewhere";
  const theirs = new TextDecoder().decode(r.theirs);
  return { mine: next, theirs, keepTheirs: () => { base = r.etag; } };
}
```

## Common mistakes

- Passing the old etag after a successful save instead of the returned `r.etag`: the next save then conflicts with
  yourself.
- Passing `undefined` for a file that exists (a conflict) when you meant "do not care": use `writeText` for that.
- Treating `ok: false` as an error to throw. It is an ordinary answer: merge, keep one, or compare.
