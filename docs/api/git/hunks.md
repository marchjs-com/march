`hunks` compares two versions of a text and groups the differences into hunks: small blocks of changed lines, each
with a few unchanged lines around it for context. This is the shape a diff view draws and the unit hunk staging works
with ("stage this block, leave that one"). Nearby changes are merged into one hunk, so the output reads like the output
of `git diff`.

## When to use

- A diff view, a review panel or a "stage / unstage hunk" button: **hunks**. Its index `i` is what `applyHunks` and
  `repo.stageHunks` take as `pick(i)`.
- Only the patch as text: **unifiedDiff** (it calls `hunks` for you).
- Every single line, including the unchanged ones, with no grouping: **diffLines**.

## How it works

The function splits both texts with `splitLines`, runs `diffLines`, and walks the edits. A hunk starts `context` lines
before the first change. If the next change is closer than `2 * context` unchanged lines, it joins the same hunk;
otherwise the hunk closes after `context` trailing lines. Identical texts give `[]`. It is synchronous, pure, and reads
no files.

## Parameters

- `oldText: string`: the text before.
- `newText: string`: the text after.
- `context = 3`: unchanged lines kept around each change. `0` gives only the changed lines.

## Returns

`Hunk[]`, in file order. Each hunk has:

- `oldStart`, `oldLines`: the range in the old text, 1-based as in `@@ -oldStart,oldLines @@`. When `oldLines` is 0
  (a pure insertion with no context) `oldStart` is the line before the insertion.
- `newStart`, `newLines`: the same for the new text.
- `lines: HunkLine[]`: each `{ op, text, a?, b? }` where `op` is `" "` (context), `"-"` (removed) or `"+"` (added),
  `text` keeps its `"\n"`, `a` is the zero-based index in the old lines and `b` in the new lines (`-` has only `a`,
  `+` only `b`).

## Example

```ts
import { hunks } from "march/git";

const before = "a\nb\nc\nd\ne\nf\ng\nh\n";
const after = "a\nB\nc\nd\ne\nf\ng\nh\ni\n";

const list = hunks(before, after, 1);
for (const [i, h] of list.entries()) {
  console.log(`hunk ${i}: -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines}`);
  for (const l of h.lines) console.log(l.op + l.text.trimEnd());
}
// hunk 0: -1,3 +1,3   then a / -b / +B / c
// hunk 1: -8,1 +8,2   then  h / +i
```

## Common mistakes

- Treating `oldStart` as zero-based. It is 1-based; the line indexes are `HunkLine.a` / `b`.
- Passing a bigger `context` and expecting the same hunk count. More context merges neighbouring hunks.
- Calling it on huge generated files in a loop on every keystroke. Cache the result per revision pair.
