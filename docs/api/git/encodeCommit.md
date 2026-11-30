`encodeCommit` writes a commit record as the bytes git stores: the tree it snapshots, its parent commits, who wrote and
who committed it and when, and the message. It is a building block for tools that create commits directly (importers,
test fixtures, a "save as commit" feature) without going through the index. For everyday work use `repo.commit()`.

## When to use

- Creating a commit object by hand, for example on top of a tree built with `encodeTree`: **encodeCommit**, then
  `repo.writeObject("commit", bytes)` and point a branch at the new id.
- Committing what the user staged: `repo.commit({ message })`; it builds the tree, sets the parents and moves the branch.
- Reading a commit: **decodeCommit**.

## How it works

The output is text in git's layout: `tree <oid>`, one `parent <oid>` line per parent (none for the first commit, two for
a merge), `author` and `committer` lines (`Name <email> <unix seconds> <+hhmm>`), an optional `gpgsig` block, an empty
line, then the message exactly as given. The function does not add a trailing newline to the message, so add `"\n"`
yourself if you want the usual layout (`repo.commit` does). The bytes are what get hashed into the commit id, so
changing any field, even the timezone, gives a different id.

## Parameters

`c: Commit`:

- `tree: string`: the id of the root tree.
- `parents: string[]`: parent commit ids.
- `author`, `committer: Person`: `{ name, email, timestamp, timezoneOffset }`. `timestamp` is Unix seconds.
  `timezoneOffset` is in minutes with the sign of JavaScript's `Date.getTimezoneOffset()`: UTC+3 is `-180`.
- `message: string`: the full message.
- `gpgsig?: string`: an existing signature block, written as it is (this module cannot create signatures).

## Returns

`Uint8Array`: the commit object's content. Store it with `repo.writeObject("commit", bytes)`.

## Example

```ts
import { encodeCommit } from "march/git";

const who = { name: "Ada", email: "ada@example.com", timestamp: Math.floor(Date.now() / 1000), timezoneOffset: 0 };

const bytes = encodeCommit({
  tree: treeOid,
  parents: parentOid ? [parentOid] : [],
  author: who,
  committer: who,
  message: "Import project\n",
});
const oid = await repo.writeObject("commit", bytes);
// Move the branch to it (see repo.refs) and call repo.refresh()
```

## Common mistakes

- Using milliseconds in `timestamp`. It is seconds.
- Getting the timezone sign backwards. East of UTC is negative here.
- Forgetting that a message without a final newline is stored as is; desktop git tools will show it fine, but `git log` output looks odd.
