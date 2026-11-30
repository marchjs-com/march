`deflate` compresses bytes into a zlib stream, the format git uses for every stored object. It wraps the browser's
(and Node's) built-in `CompressionStream`, so there is no compression code of our own to download.

## When to use

This is an internal building block, exported for code that writes git's own files (loose objects under
`.git/objects/xx/…`). In app code you never need it: `repo.writeObject(type, data)` hashes, compresses and stores an
object in one call, and `push` builds its pack for you. For ordinary compression of your own data, use
`CompressionStream` directly or the app's own file formats.

## How it works

The bytes are piped through `new CompressionStream("deflate")`, which despite its name produces the zlib format (2-byte
header, DEFLATE data, Adler-32 checksum), exactly what git reads. The function collects the result into one
`Uint8Array`. It is asynchronous, uses the platform's default compression level, and keeps the whole result in memory.
Needs a runtime with `CompressionStream` (all current browsers and Node 18+). The matching reader is `inflate`.

## Parameters

- `data: Uint8Array`: the bytes to compress.

## Returns

`Promise<Uint8Array>`: the zlib stream. `inflate(result).data` gives the original bytes back.

## Example

```ts
import { deflate, inflate, hashObject } from "march/git";

const content = new TextEncoder().encode("hello\n");
const oid = await hashObject("blob", content);

// A loose object file is the zlib stream of "blob <size>\0<content>"
const header = new TextEncoder().encode(`blob ${content.length}\0`);
const file = await deflate(new Uint8Array([...header, ...content]));
await fs.mkdir(`/.git/objects/${oid.slice(0, 2)}`);
await fs.writeFile(`/.git/objects/${oid.slice(0, 2)}/${oid.slice(2)}`, file);

console.log(new TextDecoder().decode(inflate(file).data));   // "blob 6\0hello\n"
```

## Common mistakes

- Compressing the content alone and storing it as an object: git compresses the header plus content.
- Expecting gzip output. It is zlib; gzip has a different header.
- Calling it in a loop for thousands of small objects when `repo.writeObject` or a pack would do the work in the right shape.
