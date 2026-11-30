`schemaAt(schema, path)` finds the part of a JSON Schema that applies to one place in the data. Given the schema of a
whole document and the path of a value, it returns the sub-schema that describes that value, so you can show its
description as a hint or offer its `enum` values in a picker. `TreeEditor` uses it to put the schema's `description`
as the tooltip of a value.

## When to use

- You have a schema and a path (a row, an error's `path`) and need the rules for just that value.
- Building hints, pickers or placeholders that depend on the schema around a value.
- To check data against the schema use `validateJson`; it follows the schema by itself.

## Parameters

- `schema` — a `JsonSchema` (the supported subset), or `undefined`.
- `p` — a `JsonPath`. The empty array returns the schema itself.

## Returns

The sub-schema, or `undefined` when none applies. Each step is followed like this: a number step goes through `items`;
a text step goes through `properties[key]`, and when that key is not listed, through `additionalProperties` if it is a
schema (an object, not `true` / `false`). If a step finds nothing, the answer is `undefined` from there on.

## Example

```ts
import { schemaAt, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Shown on the invoice" },
    items: { type: "array", items: { type: "object", properties: { qty: { type: "integer", minimum: 1 } } } },
  },
};

schemaAt(schema, ["name"])?.description;          // "Shown on the invoice"
schemaAt(schema, ["items", 3, "qty"])?.minimum;   // 1: any index follows `items`
schemaAt(schema, ["other"]);                      // undefined
schemaAt(undefined, ["name"]);                    // undefined
```

## Common mistakes

- Passing array indexes as text (`"3"`): only a real number follows `items`; text goes to `properties`.
- Expecting `$ref`, `oneOf` or `allOf` to be followed: only the supported subset is.
- Forgetting the `undefined` result: most places have no schema.
