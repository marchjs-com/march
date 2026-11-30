`unifiedDiff` writes the difference between two versions of one file as a unified diff: the familiar text with
`--- a/path`, `+++ b/path`, `@@ -1,3 +1,4 @@` headers and lines starting with space, `-` or `+`. Desktop git, `patch`
and code-review tools read this format, so it is what you show in a copyable patch view or put into a message.

## When to use

- A patch as text (copy button, download, a commit summary): **unifiedDiff**.
- Structured data you render yourself (coloured lines, per-hunk buttons): **hunks**.
- A diff between two whole commits: list the files with `repo.changedFiles(a, b)`, read both sides with `repo.readAt`
  and call `unifiedDiff` once per file.

## How it works

It calls `hunks(oldText, newText, context)` and prints each hunk: a header `@@ -oldStart,oldLines +newStart,newLines @@`
followed by its lines prefixed with `" "`, `"-"` or `"+"`. A line without a trailing newline is followed by
`\ No newline at end of file`, as git prints it. The output starts with the two file lines only; there is no
`diff --git` or `index` line. Identical texts return `""`, so you can test the result for emptiness. The path is used
for both sides as given, so pass it without a leading `/` if you want git-style `a/src/x.ts`.

## Parameters

- `path: string`: the file name shown in the `---` and `+++` lines.
- `oldText: string`: the text before.
- `newText: string`: the text after.
- `context = 3`: unchanged lines around each change.

## Returns

`string`: the patch, or `""` when nothing differs.

## Example

```ts
import { unifiedDiff } from "march/git";

const patch = unifiedDiff("src/app.ts", "const a = 1;\nconst b = 2;\n", "const a = 1;\nconst b = 3;\n");
console.log(patch);
// --- a/src/app.ts
// +++ b/src/app.ts
// @@ -1,2 +1,2 @@
//  const a = 1;
// -const b = 2;
// +const b = 3;

// Offer it as a download in a page
const url = URL.createObjectURL(new Blob([patch], { type: "text/x-diff" }));
```

## Common mistakes

- Expecting a new file to show as `--- /dev/null`. The header always names `a/path` and `b/path`; for an added file
  pass `""` as `oldText` and the header still says `a/path`.
- Using it on binary files. It works on text only.
- Treating an empty string as an error: it means "no difference".
