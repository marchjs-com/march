`fake(seed?)` returns a generator of believable test data: names, e-mails, words, dates, ids, numbers and lists. It is
**seeded**, so the same seed always produces the same sequence. Demos, screenshots and tests stay stable instead of
changing on every reload. The mock provider hands one to every handler as `req.fake`.

## When to use

- Filling a mock (`crud` seed functions, handlers) with realistic rows.
- Stable sample data for UI tests and screenshots.
- Security tokens or unique ids that must be unpredictable: never; this is not random in the cryptographic sense.

## How it works

`fake(seed = 1)` creates a private generator from `rng(seed)` (a small deterministic algorithm), plus a counter for ids.
Each helper takes numbers from that one stream, so the order of calls matters: calling `name()` twice gives two
different names, and the same sequence of calls gives the same results next time.

## Returns

A `Fake` object:

- `rand()` — a number in `[0, 1)`.
- `int(min, max)` — an integer, both ends included.
- `pick(list)` — one element of the list.
- `bool(p = 0.5)` — true with probability `p`.
- `name()` — "First Last" from small built-in lists.
- `email(name?)` — lower-case `first.last@example.com`, from the name you pass or a fresh one.
- `words(n = 3)` — `n` words from a short word list, separated by spaces.
- `date(daysBack = 365)` — an ISO date (`"2025-11-08"`) up to `daysBack` days before 1 January 2026 (a fixed anchor so
  results do not depend on today's date).
- `id()` — a short unique id: a counter and a random part, in base 36.
- `list(n, make)` — an array of `n` items built with `make(index)`.

## Parameters

- `seed` — any number; the default is `1`.

## Example

```ts
import { fake } from "march/net/mock";

const f = fake(42);
const users = f.list(5, (i) => ({
  id: f.id(),
  name: f.name(),
  email: f.email(),
  joined: f.date(90),
  admin: f.bool(0.1),
  bio: f.words(6),
  score: f.int(0, 100),
}));
// the same five users on every run, because the seed is 42
```

## Common mistakes

- Expecting two `fake(1)` instances to share a stream: each has its own, so both return the same values from the start.
- Changing the order of calls and expecting the old data: the stream is consumed in order.
- Using it for secrets or real uniqueness: use `crypto.randomUUID()`.
