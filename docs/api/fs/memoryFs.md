`memoryFs(files?)` creates a file system that lives in JavaScript memory. It is the simplest provider: nothing is saved
(a reload empties it), but it is instant, works everywhere (browser, tests, workers) and implements the whole
`FileSystem` interface including `watch`.

## When to use

- Tests and demos: a project in one object literal, no browser permissions.
- Scratch space: a build output, an unzipped archive, a temporary working copy.
- An in-memory default for a tool that later switches to `idbFs` (kept in the browser) or `localFs` (a real folder);
  every provider has the same methods, so the rest of the code does not change.
- To keep data across a reload, use `idbFs` or `opfsFs` instead.

## How it works

Internally it is a map of absolute path → node (file bytes or folder) plus a list of watchers. Files given in `files` are
created with their parent folders; keys may be written with or without the leading slash (`"src/a.ts"` and
`"/src/a.ts"` are the same) and values are a string (stored as UTF-8) or a `Uint8Array`. Its `kind` is `"memory"` and
`caps` are `{ persistent: false, writable: true, watch: "native" }`.

- Writes create missing parent folders. `readFile` of a folder rejects with `EISDIR`; `rm` of a non-empty folder needs
  `{ recursive: true }`.
- `watch(path, cb)` receives batches of `{ path, type: "add" | "change" | "remove" }`, delivered once per microtask. In
  memory every change comes from this object, so none is marked `external`.
- Every write gets a strictly increasing modification time, so two writes in the same millisecond still produce
  different etags.
- `writeFile` copies the bytes you give it; `readFile` returns the stored array itself, so do not modify it in place.

## Parameters

- `files` — optional `Record<string, string | Uint8Array>` of initial files.

Returns a `FileSystem`.

## Example

```ts
import { memoryFs, readText, writeText, walk } from "march/fs";

const fs = memoryFs({
  "src/main.ts": "console.log('hi');",
  "README.md": "# Demo",
});

const stop = fs.watch!("/", (changes) => console.log(changes)); // [{ path: "/src/util.ts", type: "add" }]
await writeText(fs, "/src/util.ts", "export const one = 1;");

for await (const f of walk(fs)) console.log(f.type, f.path);
console.log(await readText(fs, "/README.md"));
stop();
```

## Common mistakes

- Expecting data to survive a reload; it does not.
- Mutating the `Uint8Array` returned by `readFile` and expecting the file to stay unchanged.
