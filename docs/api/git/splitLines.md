`splitLines` cuts a text into an array of lines in which every line keeps its own `"\n"`. It is the small step before
every diff in `march/git`: `diffLines`, `hunks`, `unifiedDiff`, `applyHunks` and `merge3` all work on lines produced
this way.

## When to use

Use it whenever you call `diffLines` yourself, or when you want to walk the lines of a file and still be able to join
them back into the exact original (`lines.join("") === text`). For plain text processing where you do not care about
the line ending, `text.split("\n")` is fine, but do not feed its result to `diffLines`.

## How it works

The function matches either "some characters up to and including a newline" or "the remaining characters at the end".
That has two consequences that matter for diffs:

- An empty string gives `[]`, not `[""]`: an empty file has no lines.
- If the text does not end with a newline, the last element simply has none (`"c"` instead of `"c\n"`). So `"a\nb"` and
  `"a\nb\n"` produce a different last line, and the diff shows the change, as git does ("\ No newline at end of file").

Windows line endings are not normalised: `"a\r\n"` stays `"a\r\n"`, so a file converted from LF to CRLF differs on every line.

## Parameters

- `s: string`: the text to split.

## Returns

`string[]`: the lines in order, each with its trailing `"\n"` when it had one.

## Example

```ts
import { splitLines } from "march/git";

splitLines("a\nb\n");   // ["a\n", "b\n"]
splitLines("a\nb");     // ["a\n", "b"]   (no final newline)
splitLines("");         // []

// Joining gives back the original text exactly
const text = "first\nsecond\n";
console.log(splitLines(text).join("") === text);   // true
```

## Common mistakes

- Using `split("\n")` before a diff: the newline is lost and a missing final newline goes unnoticed.
- Trimming the lines before comparing. Whitespace is part of a line; trimming hides real changes and breaks `applyHunks`.
