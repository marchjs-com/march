`rng(seed?)` returns a function that produces **repeatable** pseudo-random numbers between 0 (included) and 1
(excluded). Call it with the same seed and you get the same sequence every time, on every machine. It is the engine under
`fake()` and under the mock provider's random delays and failures, and it is useful on its own wherever "random but
reproducible" is what you need: demo data, tests, generative visuals.

## When to use

- A reproducible sequence: tests that must not flake, screenshots, seeded demos.
- Ready-made helpers for names, e-mails and lists: use `fake(seed)`, which is built on this.
- Never for passwords, tokens or anything an attacker must not predict: use `crypto.getRandomValues`.

## How it works

It is the small `mulberry32` generator. The seed is turned into an unsigned 32-bit integer (`seed >>> 0`) as the starting
state; every call to the returned function advances that state and mixes the bits into a number in `[0, 1)`. The state
lives inside the closure, so each `rng(...)` call gives an independent generator, and two generators with the same seed
produce identical streams. Because the state is consumed one number per call, changing the **order** of calls changes
every later value.

## Parameters

- `seed` — any number; the default is `1`. Fractions and negative numbers are folded into 32 bits, so `1` and `1.9` are
  the same seed.

## Returns

A function `() => number`, each call returning the next value in `[0, 1)`.

## Example

```ts
import { rng } from "march/net/mock";

const a = rng(7);
const b = rng(7);
console.log(a() === b(), a() === b());        // true true: same seed, same stream

// a reproducible dice roll
const roll = rng(2026);
const dice = () => 1 + Math.floor(roll() * 6);
const rolls = [dice(), dice(), dice()];       // always the same three numbers
```

## Common mistakes

- Expecting `rng()` and `rng(1)` to differ: the default seed is 1.
- Sharing one generator between code paths and expecting stable values: whoever calls first takes the number; give each
  path its own `rng(seed)`.
- Treating it as secure randomness: it is not.
