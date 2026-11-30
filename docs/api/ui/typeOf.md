`typeOf(value)` names the JSON type of a value with one of six words: `"string"`, `"number"`, `"boolean"`, `"null"`,
`"object"` or `"array"`. JavaScript's own `typeof` cannot do this, because it says `"object"` for `null` and for arrays.
`TreeEditor` calls it for every row to pick the badge, the editor control and the colour, and `validateJson` calls it to
compare a value with the schema's `type`.

## When to use

- You walk a JSON value (a config, an API response) and branch on what each part is.
- You write your own JSON view or schema check on top of the same vocabulary as `TreeEditor`.
- Not for class instances, dates, maps or functions: it only knows JSON.

## Parameters

- `v` — any value.

## Returns

One of `"null"`, `"array"`, `"object"`, `"number"`, `"boolean"`, `"string"`. Integers and fractions are both
`"number"` (the schema word `"integer"` is a separate check inside `validateJson`). Anything that is not JSON, such as
`undefined`, a function or a bigint, falls through to `"string"`; a `Date` or `Map` reports `"object"`.

## Example

```ts
import { typeOf } from "march/ui";

typeOf(null);        // "null"
typeOf([1, 2]);      // "array"
typeOf({ a: 1 });    // "object"
typeOf(3.5);         // "number"
typeOf(true);        // "boolean"
typeOf("hi");        // "string"

function describe(v: unknown): string {
  switch (typeOf(v)) {
    case "array": return `list of ${(v as unknown[]).length}`;
    case "object": return `object with ${Object.keys(v as object).length} keys`;
    default: return String(v);
  }
}
```

## Common mistakes

- Using `typeof v === "object"` and forgetting `null` and arrays; use `typeOf`.
- Expecting `"undefined"`: a missing value reports `"string"`; check for `undefined` first if it can occur.
- Looking for `"integer"`: it is never returned, check `Number.isInteger` yourself.
