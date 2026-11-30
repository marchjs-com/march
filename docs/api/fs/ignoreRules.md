`ignoreRules(text, base = "/")` parses a `.gitignore` like `gitignore` does, but its function answers with three values:
`true` (ignored), `false` (explicitly re-included by a `!` rule) or `undefined` ("this file has no opinion"). The third
answer is what lets you stack several `.gitignore` files the way Git does.

## When to use

- A project with `.gitignore` files in subfolders (a monorepo): ask the deepest file first, then the one above it.
- Building tools that need to know the difference between "not ignored" and "re-included".
- One root file and a plain yes/no answer: `gitignore` is simpler.

## How it works

The rules are parsed once and tested in file order, the **last matching rule wins**. The pattern syntax is that of
`gitignore` (`*`, `**`, `?`, `[…]`, leading or inner `/` anchors, trailing `/` for folders, `!` negation, `#` comments). It
differs in two ways: the answer is three-valued, and a rule that matches a *folder above* the path matches the path too,
so `build/` makes `/build/out/a.js` `true`. Unlike `gitignore`, a later `!` rule can answer `false` for such a path.
`path` is absolute or relative to `base`, the folder that holds this `.gitignore`; a path outside `base` (or `base`
itself) gets `undefined`, so a nested file never decides about files outside its own folder.

To combine nested files, collect `[folder, rules]` pairs and walk them from the deepest folder up: the first answer that
is not `undefined` is the result.

## Parameters

- `text` — the content of a `.gitignore`.
- `base` — the folder that file is in. Default `"/"`.

Returns `(path: string, isDir?: boolean) => boolean | undefined`.

## Example

```ts
import { ignoreRules, dirname, isInside } from "march/fs";

// /.gitignore ignores *.log, /packages/app/.gitignore re-includes one
const levels = [
  ["/packages/app", ignoreRules("!important.log\n", "/packages/app")],
  ["/", ignoreRules("*.log\nbuild/\n")],
] as const; // deepest first

function isIgnored(path: string, isDir = false): boolean {
  for (const [dir, rules] of levels) {
    if (!isInside(path, dir)) continue;
    const answer = rules(path, isDir);
    if (answer !== undefined) return answer; // the nearest .gitignore with an opinion decides
  }
  return false;
}

isIgnored("/packages/app/debug.log");      // true  (root rule)
isIgnored("/packages/app/important.log");  // false (re-included below)
isIgnored("/packages/app/src/a.ts");       // false
```

## Common mistakes

- Treating `undefined` as "ignored" or `false` as "no rule": `false` means a `!` rule matched.
- Asking the shallowest file first: the deeper file must have the chance to answer.
- Passing the wrong `base`: patterns are anchored to the folder of their own `.gitignore`.
