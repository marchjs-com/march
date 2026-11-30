`keyAt(value, path)` reads the value found at a key path inside a record: `keyAt(note, "author.name")`. Given an array of
paths it returns an array of values, which is how compound keys are formed. It is the same path lookup that `march/db` uses
to compute a record's key and its index entries.

## When to use

- Working out the key or index value a record would have, in tests or in code that mirrors the database
  (`keyAt(record, "updated")`).
- Building a compound key from several fields (`keyAt(task, ["projectId", "due"])`) to look a record up with `get`.
- Reading a nested value in other code: ordinary property access (`record.author.name`) is simpler when the path is
  fixed; use `keyAt` when the path is data (a string from a config or an index definition).

## How it works

- A **string** path is split on dots and walked one property at a time: `"a.b.c"` reads `value.a.b.c`.
- If any step is `null` or `undefined`, the result is `undefined`; it never throws on a missing branch.
- An **array** of paths returns an array with one result per path, each resolved the same way (so
  `["id", "owner.name"]` gives `[1, "Ada"]`). A missing part gives `undefined` inside the array.
- Property names that contain a dot cannot be addressed: the dot always means "go deeper".
- It reads own and inherited properties alike, and does not copy or change the record.

## Parameters and returns

- `value`: the record (any value; a primitive yields `undefined` for deeper steps).
- `path`: a dotted string or an array of dotted strings (the same forms as `StoreSpec.key` and `IndexSpec.path`).
- Returns `unknown`: the value, or an array of values for an array path.

## Example

```ts
import { keyAt } from "march/db";

const task = { id: 7, project: { id: "p1", owner: { name: "Ada" } }, due: 1790000000000 };

keyAt(task, "project.owner.name");       // "Ada"
keyAt(task, ["project.id", "due"]);      // ["p1", 1790000000000]  (a compound key)
keyAt(task, "project.team.lead");        // undefined (no error)
```

## Common mistakes

- Expecting an error for a missing path: it returns `undefined`; check the result before using it as a key.
- Using a property name with a dot in it: it cannot be reached.
- Passing a path that does not match the store's `key` or an index definition, then wondering why records are not found:
  use the exact `key` or `path` declared in `openDb`.
