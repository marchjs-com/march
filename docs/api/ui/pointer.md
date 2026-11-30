`pointer(path)` turns a path into a JSON Pointer string (RFC 6901): `["users", 0, "name"]` becomes `"/users/0/name"`. A
path is the list of keys and indexes that leads to one value inside a JSON document; a pointer is the same address
written as one string. `TreeEditor` uses it as the identity of a row (its `data-ptr` attribute, the key of open / closed
state, the target of an error), and `validateJson` errors carry a `path` that you can pass to it.

## When to use

- You need a stable, comparable string for a place in a JSON value: a map key for "which rows are open", a `Map` of
  errors by location, an element id.
- You want to show a location to a person (`/items/2/price`).
- To read or change the value at a path use `getAt` / `updateAt`; to list problems use `validateJson`.

## Parameters

- `p` — a `JsonPath`: an array of strings (object keys) and numbers (array indexes). The empty array is the document
  root.

## Returns

A string made of one `/key` segment per step. Inside a key `~` is written `~0` and `/` is written `~1`, so keys that
contain a slash stay unambiguous. Numbers are written as digits. The root path gives the empty string `""` (not `"/"`).

## Example

```ts
import { pointer, validateJson } from "march/ui";

pointer([]);                          // ""
pointer(["users", 0, "name"]);        // "/users/0/name"
pointer(["a/b", "c~d"]);              // "/a~1b/c~0d"

// Group validation errors by location
const errors = validateJson({ age: -1 }, { properties: { age: { minimum: 0 } } });
const byPlace = new Map(errors.map((e) => [pointer(e.path), e.message]));
byPlace.get("/age"); // "At least 0"
```

## Common mistakes

- Expecting `"/"` for the root: it is `""`. In RFC 6901 `"/"` means the key `""` of the root.
- Building pointers by hand with `join("/")`: keys containing `/` or `~` break; call `pointer`.
- Expecting to tell `0` from `"0"` apart: both give `/0`.
