`decodeCommit` reads the bytes of a git commit object and gives you a plain object: the tree it points to, its parents,
the author and committer (name, e-mail, time), the message, and the signature block when there is one. It is the
low-level reader behind `repo.log()`; reach for it when you hold raw object bytes, for example from `repo.objects.read`.

## When to use

- Inspecting one commit you already have the bytes of: **decodeCommit**.
- Listing history with decorations (branch and tag names) in a UI: `repo.log({ limit })`, which returns decoded commits.
- Reading a single commit by id or branch name: `repo.objects.readCommit(oid)` does the read and decode in one step.
- Writing a commit: **encodeCommit**.

## How it works

A commit is header lines (`tree`, `parent`, `author`, `committer`, `gpgsig`) followed by an empty line and the message.
The function reads the headers in order, collects every `parent` line (a root commit has none, a merge has two or more),
parses the `Name <email> seconds +hhmm` person lines, and takes everything after the first blank line as the message,
trailing newline included. A multi-line `gpgsig` is unfolded (continuation lines start with a space). Headers it does
not know are ignored, so they are lost if you encode the result again. A person line that does not match the expected
shape becomes `{ name: <whole line>, email: "", timestamp: 0, timezoneOffset: 0 }`.

## Parameters

- `b: Uint8Array`: the commit object's content (without the `commit <size>\0` header).

## Returns

`Commit`: `{ tree, parents, author, committer, message, gpgsig? }`. A `Person` is `{ name, email, timestamp,
timezoneOffset }`: `timestamp` in Unix seconds, `timezoneOffset` in minutes with the sign of
`Date.getTimezoneOffset()` (UTC+3 is `-180`).

## Example

```ts
import { decodeCommit } from "march/git";

const oid = await repo.resolve("HEAD");
const commit = decodeCommit((await repo.objects.read(oid)).data);

console.log(commit.message.split("\n")[0]);                 // the subject line
console.log(commit.author.name, commit.parents.length);     // 0 for the first commit, 2 for a merge
console.log(new Date(commit.author.timestamp * 1000).toLocaleString());
```

## Common mistakes

- Multiplying `timestamp` wrongly: it is seconds, `new Date` wants milliseconds.
- Expecting the message trimmed. It keeps its trailing newline.
- Checking `gpgsig` as proof of a valid signature. It only carries the text; this module does not verify it.
