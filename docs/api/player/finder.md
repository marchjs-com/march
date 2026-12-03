`finder(find, matchCase?)` builds the regular expression behind the editor's "find" field. The text you type is escaped, so characters like `.` or `(` are searched for literally, and the expression is global and Unicode-aware. It returns `null` for an empty query.

## When to use

- You count or highlight matches in cues the same way `replaceText()` does.
- A find field that must never throw on special characters.
- For a full regular-expression search, build your own `RegExp`.

## Parameters

- `find`: the text to look for, as typed.
- `matchCase`: `true` to match capitals exactly. By default the search ignores case (flags `giu`).

## Returns

A `RegExp` (with flags `gu` or `giu`), or `null` when `find` is empty. The expression has the `g` flag: reset `lastIndex` when you reuse it with `test()` or `exec()`, or use `String.match`.

## Example

```tsx
import { finder } from "march/player";

const re = finder("(laugh)"); // parentheses are searched literally
const count = (text: string) => text.match(re!)?.length ?? 0;
count("(laugh) and (LAUGH)"); // 2: case is ignored

finder(""); // null
finder("Hi", true); // /Hi/gu, capitals must match
```

## Common mistakes

- Reusing the same regular expression with `.test()` in a loop: the `g` flag keeps `lastIndex` between calls; use `text.match(re)`.
- Expecting Turkish dotted/dotless case folding: standard case folding is used (`i` and `İ` differ).
