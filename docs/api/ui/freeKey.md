`freeKey(obj, base)` finds an object key that is not used yet: `base` if it is free, otherwise `base2`, `base3`, and so
on. It is the small helper behind "add a field" and "duplicate": `TreeEditor` calls it so that a new row gets the
name `key`, `key2`, … and a copy of `server` becomes `server_copy`, without overwriting anything.

## When to use

- You add an entry to an object and the name is not chosen by the user yet.
- You duplicate an entry and need a unique name: `freeKey(parent, "item_copy")`.
- Together with `insertAfter` (which takes the key for the new entry) and `updateAt`.

## Parameters

- `obj` — the object whose keys must not be reused (not modified).
- `base` — the preferred name, default `"key"`.

## Returns

A string: `base` when `obj` has no such key, otherwise the first of `base2`, `base3`, … that is also free (the counting
starts at 2).

## Example

```ts
import { freeKey } from "march/ui";

const fields = { key: 1, key2: 2, name: "x" };

freeKey(fields);              // "key3"
freeKey(fields, "name");      // "name2"
freeKey(fields, "title");     // "title"
freeKey({}, "item_copy");     // "item_copy"
```

## Common mistakes

- Using it for array items: arrays have indexes, not names.
- Treating the result as reserved: it is free at the moment of the call. If you add two entries in a row from the same
  old object, call it again on the updated object.
- Assuming names of built-in object members are free: the check is `in`, so a base such as `"constructor"` or
  `"toString"` counts as taken and you get `constructor2`.
