`compareKeys(a, b)` compares two database keys the way IndexedDB orders them and returns a number you can use with
`Array.prototype.sort`: negative if `a` comes first, positive if `b` does, `0` if they are equal. `march/db` uses it for its
in-memory backend, for `inRange`, and to match changes to live queries; export it so your own code orders keys identically.

## When to use

- Sorting an array of keys (or records by a key) in the same order the database would: `keys.sort(compareKeys)`.
- Checking whether two keys are equal when they may be dates or arrays (`compareKeys(a, b) === 0`), where `===` fails.
- Anything else, such as ordinary strings or numbers outside a database: use plain comparison. This is internal-ish
  plumbing for code that works next to `march/db`.

## How it works

IndexedDB orders keys first by **type**, then within a type:

1. numbers (compared numerically);
2. dates (by time);
3. strings (in UTF-16 code unit order: `"B" < "a"`, no locale rules);
4. binary data (`ArrayBuffer` or typed arrays, byte by byte, shorter first when one is a prefix);
5. arrays (item by item with the same rules; a shorter array that is a prefix of a longer one comes first).

So every number sorts before every string, and `[1, "a"]` sorts after `[1]` but before `[2]`. Values of any other type
(booleans, `null`, plain objects) are not valid keys; they all rank as equal to each other and compare as `0`, so do not
rely on them.

Because it is a plain comparator, `compareKeys(a, b)` for numbers returns `a - b` and for dates the difference in
milliseconds: use the sign, not the exact value.

## Parameters and returns

- `a`, `b`: two keys (`DbKey`: number, string, `Date`, binary or an array of them).
- Returns a `number`: `< 0`, `0` or `> 0`.

## Example

```ts
import { compareKeys } from "march/db";

// Order mixed keys exactly like an IndexedDB index would
const keys = ["b", 3, new Date(2026, 0, 1), ["x", 2], "a", ["x", 1], 1];
keys.sort(compareKeys);
// 1, 3, the date, "a", "b", ["x", 1], ["x", 2]

// Date keys are equal by time, not by identity
compareKeys(new Date(2026, 0, 1), new Date(2026, 0, 1)); // 0
```

## Common mistakes

- Comparing dates or arrays with `===`: two equal keys are different objects.
- Using it for human-friendly sorting of text: it does not follow locale rules (`localeCompare` does).
- Passing a boolean, `null` or an object: they are not valid keys and compare as `0`.
