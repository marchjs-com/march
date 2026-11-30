`diffLines` compares two arrays of lines and returns the shortest list of edits that turns the first into the second:
which lines stay, which are removed, which are added. It is the engine under every other diff function in `march/git`
(`hunks`, `unifiedDiff`, `applyHunks`, `merge3`). You use it directly when you want to draw your own diff view and
need the raw line-by-line answer rather than grouped hunks.

## When to use

- You need the full list of unchanged, removed and added lines (a side-by-side view, a blame-like overlay): **diffLines**.
- You want change blocks with surrounding context, as a diff view or hunk staging uses them: **hunks**.
- You want the text of a patch (`--- a/…`, `@@ … @@`): **unifiedDiff**.

## How it works

The input is lines, not text. Split text with `splitLines` first so every line keeps its `"\n"`; a file without a final
newline then differs from one with it, as in git. The algorithm is the Myers shortest edit script. Before it runs, the
common prefix and suffix are trimmed, and lines are compared as integers, so large files that changed in the middle
stay fast. It is synchronous and does not touch any file system.

## Parameters

- `a: string[]`: the old lines.
- `b: string[]`: the new lines.

## Returns

An `Edit[]` in order. Each edit is `{ op, a, b }`:

- `op: "="`: the line is in both; `a` is its index in the old array and `b` its index in the new one.
- `op: "-"`: the line was removed; `a` is its old index, `b` is where it would sit in the new array.
- `op: "+"`: the line was added; `b` is its new index, `a` is where it would sit in the old array.

Indexes are zero-based. Reading the edits top to bottom, taking `a[e.a]` for `=` and `-` and `b[e.b]` for `+`, rebuilds
the old side and the new side.

## Example

```ts
import { diffLines, splitLines } from "march/git";

const oldLines = splitLines("one\ntwo\nthree\n");
const newLines = splitLines("one\n2\nthree\nfour\n");

for (const e of diffLines(oldLines, newLines)) {
  // "=" lines exist on both sides, "-" only in the old text, "+" only in the new text
  const text = e.op === "+" ? newLines[e.b] : oldLines[e.a];
  console.log(e.op, text?.trimEnd());
}
// = one   - two   + 2   = three   + four
```

## Common mistakes

- Passing whole strings. Split them first, with `splitLines`; otherwise you get one giant line.
- Splitting with `text.split("\n")`. That drops the newline, so a missing final newline is no longer detected.
- Expecting word or character level changes. The unit is the line; a one-character change replaces the whole line.
