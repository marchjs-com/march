`inRange(key, query)` answers "does this key satisfy the query's key conditions?" It checks `eq`, `gt`, `gte`, `lt`, `lte` and
`prefix` of a `DbQuery` against one key and returns `true` or `false`. The in-memory backend of `march/db` uses it to select
records; you can use it to filter records you already hold in the same way the database would.

## When to use

- Applying a database query to data you have in memory (a cached list, a test): `rows.filter((r) => inRange(r.updated, q))`.
- Writing your own live filter that mirrors a query you pass to `store.find`.
- Reading from the database itself: use `store.find(query)`; it asks IndexedDB, which is faster for big stores.

## How it works

Every condition present in the query must hold; absent ones are ignored. Keys are compared with `compareKeys`, so dates
and arrays work, not only numbers and strings.

- `eq`: the key equals it.
- `gt` / `gte`: the key is greater than / greater than or equal to it.
- `lt` / `lte`: the key is less than / less than or equal to it.
- `prefix`: the key is a **string** that starts with it. A number or date key never matches a `prefix`.

Only these six fields are read. `index`, `order`, `limit`, `offset` and `filter` are ignored here: `inRange` is about the
key, not about which index it came from, nor paging, nor sorting.

## Parameters and returns

- `k`: the key to test (`DbKey`).
- `q`: a `DbQuery` (only the key conditions matter).
- Returns `boolean`.

## Example

```ts
import { inRange, keyAt } from "march/db";

interface Task { title: string; due: number }
const tasks: Task[] = [
  { title: "Pay rent", due: 5 },
  { title: "Call Ada", due: 12 },
  { title: "Plan trip", due: 20 },
];

// The same condition you would pass to store.find({ index: "due", gte: 10, lt: 20 })
const query = { gte: 10, lt: 20 };
const dueMid = tasks.filter((t) => inRange(keyAt(t, "due"), query));
// [{ title: "Call Ada", due: 12 }]
```

## Common mistakes

- Expecting `limit` or `order` to be applied: only the key conditions are checked.
- Using `prefix` with non-string keys: it returns `false`.
- Mixing key types in a range (`gt: 5` against a string key): keys of different types are ordered by type, so a string is
  greater than any number.
