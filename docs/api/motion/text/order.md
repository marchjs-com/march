`order(n, from?)` returns the stagger rank of each of `n` parts: a number per part that says "how far from the start
of the sequence am I". Every text effect multiplies the rank by its `stagger` to get a part's start delay, so `order`
is what makes `from: "center"` or `from: "random"` work.

## When to use

- Writing your own staggered effect, or driving another animation (cards, list rows) with the same patterns as the
  text effects: **order**.
- Just choosing where a built-in effect starts: pass `from` in its options and do not call `order` yourself.

## Parameters

- `n` - how many parts there are. `0` returns an empty array.
- `from` - where the sequence starts, default `"start"`:
  - `"start"`: ranks `0, 1, 2, ...` (first part first).
  - `"end"`: reversed, the last part has rank 0.
  - `"center"`: the distance from the middle, so the middle parts have the lowest rank and the ends the highest. For
    an even count the two middle parts both have `0.5`.
  - `"edges"`: the opposite, the first and last parts have rank 0 and the middle ones the highest.
  - `"random"`: a shuffled permutation of `0..n-1`. Each call gives a new order.

## Returns

An array of `n` numbers (ranks, not delays). Equal ranks start together. To get a delay, multiply by your stagger
step: `delay = base + rank[i] * step`.

## Example

```ts
import { order, splitText } from "march/motion/text";

const el = document.querySelector<HTMLElement>("h2")!;
const { parts, revert } = splitText(el, "char");

// Characters fade in from the middle outwards, 40 ms per rank
const ranks = order(parts.length, "center");
parts.forEach((p, i) => {
  p.animate({ opacity: [0, 1] }, { duration: 300, delay: ranks[i]! * 40, fill: "both" });
});
// Later: revert() puts the original text back
```

## Common mistakes

- Treating the ranks as milliseconds: they are unitless positions in the sequence.
- Expecting the same order twice with `"random"`: compute it once and reuse the array.
