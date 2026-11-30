`insertAfter(root, path, value, key?)` returns a copy of a JSON value with a new entry added right after the one at
`path`. In an array the value becomes the next element; in an object it is added under `key`, directly after the key at
`path`, so the order of keys stays meaningful. `TreeEditor` uses it for "add after" and "duplicate": a new row appears
below the one you used.

## When to use

- Adding an item next to an existing one (not at the end) in a list or object held in a signal.
- Duplicating an entry: `insertAfter(root, path, structuredClone(old), freeKey(parent, "item_copy"))`.
- To append to the end of an array just build the new array yourself or use `updateAt`.

## Parameters

- `root` — the JSON value (not modified).
- `p` — the path of the entry to insert after. It needs at least one step: the last step is the index or key to insert
  behind.
- `value` — what to insert.
- `key` — the name of the new entry when the parent is an object. Ignored for arrays. A missing or already taken key gets
  a free name (`key`, `key2`, …), so nothing is overwritten.

## Returns

A new root. For an array parent a new array with `value` spliced in at index + 1 (later items move down by one); for an
object parent a new object with `key: value` placed right after the key at `p`. If `p` names no key of the object, the
entry is appended at the end.

## Example

```tsx
import { insertAfter, freeKey, getAt } from "march/ui";

let $doc = { steps: ["plan", "build"], limits: { cpu: 2, ram: 4 } };

// array: new item after index 0
$doc = insertAfter($doc, ["steps", 0], "review") as typeof $doc; // ["plan", "review", "build"]

// object: a new key after "cpu", named so that it does not clash
const key = freeKey($doc.limits, "disk");
$doc = insertAfter($doc, ["limits", "cpu"], 10, key) as typeof $doc; // { cpu, disk: 10, ram }
getAt($doc, ["limits", "disk"]); // 10
```

## Common mistakes

- Forgetting `key` for an object: the entry is stored under a generated name (`key`, `key2`, …), not one you chose. Pass
  the name you want, and use `freeKey` when you need to know it.
- Passing a `key` that already exists: the new entry gets a free name instead (the existing one is never overwritten),
  so it may not sit under the name you passed.
- Passing the path of the parent rather than of the sibling to insert after: in an object an unknown anchor appends at the end.
