`merge3` is a three-way text merge. You give it the common ancestor (`base`) and two versions that were both edited
from it (`ours` and `theirs`); it combines the changes of both. Where only one side touched a region, that side wins.
Where both changed the same lines differently, it leaves git's conflict markers in the text and counts them, so the
user can settle it by hand. It is what a merge, rebase, cherry-pick or stash apply runs on every text file.

## When to use

- Combining two edits of one text (a document edited in two tabs, a synced file changed on two devices): **merge3**.
- Merging branches of a repository: call `repo.merge(ref)`; it finds the base commit and runs `merge3` per file.
- Choosing blocks from one comparison: **applyHunks**.

## How it works

Shortcuts first: if both sides are equal, or one side equals `base`, the answer is the other side with no conflicts. Otherwise
the function aligns the lines of `ours` and `theirs` to `base` with `diffLines`, walks the base, and processes the
regions in which either side differs. A region that changed on one side only, or the same way on both, merges cleanly.
A region changed differently on both sides becomes a conflict block:

```text
<<<<<<< ours
(our lines)
=======
(their lines)
>>>>>>> theirs
```

A missing final newline inside a conflict side is added so the markers stay on their own lines. There is no `|||||||` base
section. It is synchronous, pure and line-based, so it does not understand code structure.

## Parameters

- `base: string`: the common ancestor text.
- `ours: string`: the version you keep (the current branch).
- `theirs: string`: the version you bring in.
- `labels = { ours: "ours", theirs: "theirs" }`: the names printed after the markers, e.g. a branch name.

## Returns

`{ text: string, conflicts: number }`: the merged text and how many conflict blocks it contains. `conflicts === 0` means a
clean merge.

## Example

```ts
import { merge3 } from "march/git";

const base = "title\nbody\nfooter\n";
const mine = "My title\nbody\nfooter\n";
const other = "title\nbody\nfooter v2\n";

const clean = merge3(base, mine, other);
// { text: "My title\nbody\nfooter v2\n", conflicts: 0 }: they touched different lines

const clash = merge3(base, "A\nbody\nfooter\n", "B\nbody\nfooter\n", { ours: "main", theirs: "feature" });
console.log(clash.conflicts);   // 1: the first line holds <<<<<<< main … >>>>>>> feature
```

## Common mistakes

- Passing the wrong base (for example the older of two edits instead of their common ancestor): you get false
  conflicts or silently lost changes.
- Saving the result without checking `conflicts`. A non-zero count means the text still has markers.
- Using it on binary data or minified files: one changed line is the whole file.
