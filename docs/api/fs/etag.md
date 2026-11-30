`etag(stat)` returns the "version tag" of a file from its `FsStat`: a short string that changes whenever the file's
content changes. You keep the tag you saw when you read a file and compare it later to find out whether someone else
changed the file meanwhile.

## When to use

- An editor that remembers which version of a file it loaded: `const tag = etag(await fs.stat(path))`.
- Passing the tag to `saveChecked(fs, path, data, tag)` to write only when the file is unchanged.
- Deciding whether a file on disk differs from the copy you opened, without reading its bytes.

## How it works

If the provider put an `etag` in the stat (memory and IndexedDB do), `etag` returns it. Otherwise it builds one from the
modification time and size (`mtimeMs` rounded and `size`, both in base 36, joined with `-`), which is what the folder
providers (`localFs`, `opfsFs`) rely on. A `null` stat (the file does not exist) gives `undefined`, and `saveChecked`
reads `undefined` as "the file must not exist yet". The tag is only meant to be compared for equality; do not parse it,
and do not compare tags across different providers.

## Parameters

- `st` — the result of `fs.stat(path)`: an `FsStat` or `null`.

Returns `string | undefined`.

## Example

```ts
import { memoryFs, etag, saveChecked, readText } from "march/fs";

const fs = memoryFs({ "/a.txt": "one" });

// open the file and remember its version
const text = await readText(fs, "/a.txt");
const opened = etag(await fs.stat("/a.txt"));

// something else edits it
await fs.writeFile("/a.txt", "two");

// our save notices the conflict instead of overwriting
const res = await saveChecked(fs, "/a.txt", text + "!", opened);
if (!res.ok) console.log("changed elsewhere, theirs:", res.theirs && new TextDecoder().decode(res.theirs));
```

## Common mistakes

- Comparing the tag with a modification time or a hash of the content: it is neither.
- Forgetting that `undefined` means "missing": a read file always has a string tag.
