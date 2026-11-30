`hashObject` computes the id git would give an object: the SHA-1 of its type, its size and its bytes, written as 40
hex characters. In git everything is addressed by this id (a file's content, a folder listing, a commit), so it is the
way to ask "is this exactly the content git already has?" without storing anything.

## When to use

- Checking whether a file changed against a known blob id, or computing an id for content before you write it: **hashObject**.
- Actually storing an object in a repository: `repo.writeObject(type, data)`; it hashes, compresses and writes.
- Hashing for security (passwords, integrity of downloads): not this. SHA-1 here is git's identity scheme, not a
  security feature; use `crypto.subtle.digest("SHA-256", …)`.

## How it works

Git hashes not the raw bytes but a header followed by them: `"<type> <length>\0"` + data. `hashObject` builds that
header, concatenates, and runs SHA-1 through the platform's Web Crypto. The same bytes with a different `type` give a
different id (a blob and a commit with identical bytes are different objects). The result matches `git hash-object`
on the command line, so ids computed here line up with ids in any repository. It is asynchronous because Web Crypto
is.

## Parameters

- `type: ObjectType`: `"blob"` (file content), `"tree"` (a folder listing), `"commit"` or `"tag"`.
- `data: Uint8Array`: the object's content bytes (without the header).

## Returns

`Promise<string>`: the 40-character lowercase hex id.

## Example

```ts
import { hashObject } from "march/git";

const utf8 = (s: string) => new TextEncoder().encode(s);

// Same as `echo -n "hello" | git hash-object --stdin`
const oid = await hashObject("blob", utf8("hello"));
console.log(oid);   // "b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0"

// Has this file changed since the blob I saved earlier?
const same = (await hashObject("blob", utf8(editorText))) === savedOid;
```

## Common mistakes

- Hashing text with line endings that differ from the stored file (CRLF vs LF). The ids differ because the bytes differ.
- Passing a string. The data is bytes: encode with `TextEncoder` first.
- Expecting the id to depend on the file name or mode. A blob id is the content only; names and modes live in the tree.
