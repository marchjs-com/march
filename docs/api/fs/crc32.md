`crc32(bytes)` computes the CRC-32 checksum of a byte array: a 32-bit number that changes when the data changes. It is
the checksum zip files store for every entry, and `march/fs` uses it in `toZip` (writing) and `zipFs` (reading).

## When to use

- You write or read zip data yourself and need the entry checksum.
- A quick, cheap "did these bytes change or get corrupted" check.
- Not for security or identity: CRC-32 is easy to collide on purpose and short. For a content hash use
  `crypto.subtle.digest("SHA-256", …)`; for "has this file changed" in the file system use `etag`.

## How it works

It is the standard CRC-32 (the IEEE polynomial `0xEDB88320`, initial value and final inversion included), the same value
`zip`, `gzip` and PNG use. A 256-entry table is built once, then each byte updates the running value. The result is an
unsigned 32-bit integer (`0` to `4294967295`), not a signed one. The `Uint8Array` is only read.

## Parameters

- `d` — the bytes. Turn text into bytes first (`new TextEncoder().encode(text)`).

Returns `number`.

## Example

```ts
import { crc32 } from "march/fs";

const bytes = new TextEncoder().encode("123456789");
crc32(bytes).toString(16); // "cbf43926", the well-known check value of CRC-32

// compare two payloads cheaply
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && crc32(a) === crc32(b);
```

## Common mistakes

- Passing a string: it expects a `Uint8Array`.
- Expecting a hex string: format it yourself with `toString(16).padStart(8, "0")`.
- Using it as a hash for deduplicating unknown data: equal CRCs do not prove equal content.
