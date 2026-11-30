`distance(a, b, max?)` counts how many single-character edits turn one string into the other: an insertion, a deletion, a
substitution, or swapping two neighbouring characters each cost 1. `"kitten"` to `"sitting"` is 3; `"form"` to `"from"` is 1.
It is the engine behind fuzzy search ("did you mean…", typo-tolerant filters): the smaller the number, the more alike the
two strings are.

## When to use

- Typo-tolerant matching in a search box or a command palette: keep results whose distance to the query is small.
- Ranking suggestions by closeness.
- Plain "contains" or "starts with" matching: use `fold()` and string methods; `distance` is for near matches. For a ready
  ranked search with scoring, use `rank()` / `score()`.

## Parameters

- `a`, `b`: the two strings, compared **as written**: upper and lower case differ, accents differ. Run both through
  `fold()` first when you want a forgiving comparison.
- `max`: optional upper bound (default `Infinity`). When the real distance would exceed it, the function stops early and
  returns `max + 1` instead of the exact number. Pass it whenever you only care about "close enough": it makes the check
  much faster on long strings.

## Returns

A whole number: the edit distance (0 when equal). Transpositions of adjacent characters count as one edit (the "optimal
string alignment" variant of Damerau-Levenshtein). With `max`, any result above it is reported as `max + 1`.

## Example

```ts
import { distance, fold } from "march/ui";

distance("kitten", "sitting");        // 3
distance("from", "form");             // 1 (swapped neighbours)
distance("abc", "abc");               // 0
distance("hello", "helicopter", 2);   // 3 (= max + 1): "too far, no need to know exactly"

// Suggest commands that are within 2 typos of what was typed (case and accents ignored)
const typed = fold("Ayarlar");
const suggestions = commands.filter((c) => distance(fold(c.name), typed, 2) <= 2);
```

## Common mistakes

- Comparing without `fold()`: `"Ada"` and `"ada"` are distance 1.
- Treating the returned number as exact when `max` was given and exceeded: it is just `max + 1`.
- Using it on very long texts without `max`: the work grows with the product of the two lengths.
