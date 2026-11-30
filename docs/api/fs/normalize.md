`normalize` turns any path string into the one canonical form every `march/fs` function works with: absolute, POSIX
style, with a single leading `/` and no `.`, `..`, doubled or trailing slashes. It is the first thing each provider does
to a path you pass in, so `"src//lib/../a.ts"` and `"/src/a.ts"` always mean the same file.

## When to use

- Comparing or storing paths yourself (map keys, a "recent files" list, a tree's open-folder set): normalize first so two
  spellings of one file are equal.
- Cleaning a path that came from a user, a zip entry or a Windows-style string before you build another path from it.
- Not needed before calling `readText`, `writeText` or `fs.readFile`: they normalize for you.

## How it works

It replaces every `\` with `/`, splits on `/`, drops empty parts and `.`, and lets each `..` remove the previous part.
A `..` at the top is simply ignored, so a normalized path can never climb out of the root: `normalize("/../../etc")`
is `"/etc"`. A relative input is treated as if it started at the root (`"a/b"` becomes `"/a/b"`), and an empty string
becomes `"/"`. It does no I/O and does not touch the file system.

## Parameters

- `path` — any string. Returns the normalized `string`, never empty, always starting with `/`.

## Example

```ts
import { normalize } from "march/fs";

normalize("a//b/../c/");       // "/a/c"
normalize("src\app\main.ts"); // "/src/app/main.ts"
normalize("../../x");          // "/x"  (cannot escape the root)
normalize("");                 // "/"
```

## Common mistakes

- Expecting it to resolve against a "current folder": there is none, relative paths start at `/`.
- Using it for URLs or `file://` addresses; it only understands slash-separated paths.
