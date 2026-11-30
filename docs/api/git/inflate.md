`inflate` decompresses a zlib stream and tells you how many input bytes the stream took. Git stores objects compressed
with zlib, and a pack file puts many such streams back to back with no length in front of them, so the reader must learn
where each one ends by decoding it. This is why `march/git` has its own small synchronous inflater instead of the
browser's `DecompressionStream`.

## When to use

This is an internal building block exported for tools that read git files directly (a custom pack reader, a loose
object inspector). In app code you do not need it: `repo.objects.read(oid)` returns the decompressed content of any
object. To decompress ordinary data, use the platform's `DecompressionStream("deflate")`; reach for `inflate` only when
you must know where the stream ended.

## How it works

It skips the two-byte zlib header (git never uses a preset dictionary), decodes the DEFLATE blocks (stored, fixed and
dynamic Huffman) into a growing buffer, then accounts for the 4-byte Adler-32 checksum at the end. It does not verify
the checksum. It runs synchronously on the calling thread, so for very large objects consider doing it in a worker.
`sizeHint` is the expected output size: giving the real size (a pack entry header states it) avoids growing the buffer.

## Parameters

- `src: Uint8Array`: the bytes holding the stream (it may continue past the end of the stream).
- `start = 0`: where the stream starts in `src`.
- `sizeHint = 0`: the expected decompressed size; only an optimisation.

## Returns

`{ data: Uint8Array, used: number }`: the decompressed bytes and the number of input bytes the stream occupied, header
and checksum included. The next stream, if any, starts at `start + used`.

It throws a plain `Error` (not a `GitError`) when the data is truncated (`git: truncated zlib stream`) or has an invalid
block (`git: bad zlib block`).

## Example

```ts
import { inflate, deflate } from "march/git";

const packed = await deflate(new TextEncoder().encode("hello hello hello"));

// Two streams back to back, as in a pack file
const both = new Uint8Array([...packed, ...packed]);
const first = inflate(both, 0);
const second = inflate(both, first.used);
console.log(new TextDecoder().decode(second.data), second.used === packed.length);
```

## Common mistakes

- Giving it gzip data (header `1f 8b`). It reads zlib only.
- Assuming it throws `GitError`: catch `Error` around it, or around the whole operation.
- Using `used` as the compressed length from a pack header: it is measured by decoding, so it needs the real bytes.
