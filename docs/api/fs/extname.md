`extname` returns a file's extension including the dot (`"a.ts"` gives `".ts"`), or an empty string when it has none.
Use it to decide how to treat a file: which icon, which editor language, whether it is an image.

## When to use

- Mapping a file to a language, icon or MIME type with a lookup table keyed by extension.
- Filtering a listing (`extname(e.name) === ".md"`).
- For the whole file name use `basename`.

## How it works

It takes the `basename`, finds the last `.` in it and returns from there to the end. Only the last dot counts, so
`"a.test.ts"` gives `".ts"` and `"archive.tar.gz"` gives `".gz"`. A dot at the very start does not start an extension: a
dotfile such as `".gitignore"` and a name without a dot such as `"Makefile"` both give `""`. A trailing dot (`"a."`)
gives `"."`. Only the last path part is looked at, so a dot in a folder name (`"/v1.2/readme"`) is ignored. The result
keeps its case (`".TS"` stays `".TS"`).

## Parameters

- `path` — a path or just a file name. Returns a `string`.

## Example

```ts
import { extname } from "march/fs";

const language: Record<string, string> = { ".ts": "typescript", ".tsx": "typescript", ".css": "css", ".md": "markdown" };
const langOf = (path: string): string => language[extname(path).toLowerCase()] ?? "plaintext";

extname("/src/app.test.ts"); // ".ts"
extname("/.gitignore");      // ""
extname("/v1.2/readme");     // ""
langOf("/src/App.TSX");      // "typescript"
```

## Common mistakes

- Comparing with `"ts"` instead of `".ts"`: the dot is part of the result.
- Forgetting the case: lower-case it before looking up a table.
- Expecting `".tar.gz"` for a double extension; only the last part is returned.
