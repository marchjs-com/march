`applyHunks` takes the old version of a text, the new version, and a yes/no question for every change block, and returns
the old text with only the chosen blocks applied. It is what lets a user stage one part of a file: the index gets the
picked hunks, the rest stays in the working folder as an unstaged change. Unstaging is the same call seen from the other
side.

## When to use

- Partial staging in your own UI (checkboxes next to hunks): **applyHunks**, or, when you work on a repository,
  `repo.stageHunks(path, pick)` and `repo.unstageHunks(path, pick)`, which call it for you.
- Accepting some of the changes of a suggested rewrite (an AI edit, a merge preview): the same function.
- Applying everything: do not bother, the answer is `newText`.

## How it works

The hunks come from `hunks(oldText, newText, context)`, numbered from 0 in file order. The function walks the old lines
and, for each hunk, asks `pick(i)`. A picked hunk replaces its old lines with its new ones; an unpicked hunk leaves the
old lines untouched. Everything between hunks is copied as it was. Because the hunk numbers depend on `context`, call
`hunks` with the same `context` you pass here when you render the list the user chooses from. The function is
synchronous and pure.

## Parameters

- `oldText: string`: the base text (for staging: what the index has).
- `newText: string`: the target text (for staging: what the folder has).
- `pick: (i: number) => boolean`: true to apply hunk number `i`.
- `context = 3`: must match the `context` used to show the hunks.

## Returns

`string`: `oldText` with the picked hunks applied. All picked gives `newText`; none picked gives `oldText`.

## Example

```ts
import { hunks, applyHunks } from "march/git";

const indexText = "a\n1\nb\nc\nd\ne\nf\ng\n2\nh\n";
const workText = "a\nONE\nb\nc\nd\ne\nf\ng\nTWO\nh\n";

const list = hunks(indexText, workText, 1);   // two separate hunks: the 1 line and the 2 line
const chosen = new Set([0]);                  // the user ticked only the first one

const staged = applyHunks(indexText, workText, (i) => chosen.has(i), 1);
// "a\nONE\nb\nc\nd\ne\nf\ng\n2\nh\n": only the first change is in
```

## Common mistakes

- Using a different `context` for the list and for `applyHunks`. The indexes then point at different blocks.
- Calling it with texts that changed after the user ticked the boxes. Recompute the hunks and ask again.
- Using it as a three-way merge. It applies hunks of one comparison; for two diverging edits use `merge3`.
