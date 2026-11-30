`TYPES` is the table of field types that `schema()` knows: `text`, `email`, `money`, `date`, `pick`, `list`, `json` and
the rest. Each entry says how a raw value is cleaned (`coerce`), what "empty" looks like (`empty`), how a non-empty value
is checked (`check`) and how a table shows it (`format`). Every schema looks its fields' types up here, which is why
a typo in `type` throws and why a type you add is available everywhere.

## When to use

- To add a type: call **fieldType**, which writes into this table. Do not assign into `TYPES` yourself in app code.
- To see what exists: `Object.keys(TYPES)`, or read an entry to learn exactly what a type does with input.
- In tests and tools that need a type's behaviour without building a schema, read the entry directly.

## How it works

`TYPES` is a plain, mutable `Record<string, FieldTypeDef>`. The built-in types:

- Text-like: `text`, `textarea`, `password`, `time` (`HH:MM`), `color` (`#RRGGBB`) keep the value as a string; `email`,
  `url` and `phone` trim or clean it and check its shape (`url` accepts `https://`, and `http://` unless the field sets
  `httpsOnly`; `phone` keeps digits and a leading `+`, 7 to 15 of them).
- Numbers: `number`, `int` (truncated, must be whole), `money` (shown as money in the field's `currency`, default USD),
  `percent`. Text like `"1.234,50"`, `"12,5"` and `"1,234.50"` is understood; unreadable text becomes an "Enter a
  number" error. Empty is `null`.
- `bool` is true for `true`, `"true"`, `"on"` and `1`; empty is `false`.
- `date` becomes `"YYYY-MM-DD"`, `datetime` an ISO string; both are `null` when empty.
- `pick` must equal one of the field's options; `multi` is an array of them; `list` splits text on commas and new lines
  into trimmed strings (`[]` when empty).
- `json` parses text (invalid text fails with "Invalid JSON"), `file` passes a `File` or `null`, `hidden` passes
  anything and is left out of tables.
- Types added by other modules, such as `records` (rows of a sub-schema), are registered into the same table when that
  module is loaded.

An entry has `coerce(value, field)`, `empty`, optional `check(value, field)` returning a message or `null` (called for
non-empty values only), optional `format(field)` and optional `hidden` (`true`: the field gets no table column).

## Example

```ts
import { TYPES, fieldType, schema } from "march/schema";

Object.keys(TYPES);                           // ["text", "textarea", …, "hidden"] plus anything registered
TYPES.bool!.empty;                            // false

const Order = schema({ qty: "int", total: { type: "money", currency: "EUR" } });
Order.parse({ qty: "12.9", total: "1.234,50" }); // { qty: 12, total: 1234.5 }
Order.columns()[1]!.format;                      // ["money", "EUR"]  (from TYPES.money.format)

// extend through the function, not by assigning
fieldType("slug", {
  coerce: (v) => String(v ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"),
  empty: "",
});
schema({ slug: "slug" }).parse({ slug: "Hello World!" }); // { slug: "hello-world-" }
```

## Common mistakes

- Mutating a built-in entry in place (`TYPES.text.coerce = …`): it changes every schema in the app, including library
  forms. Register a new name instead.
- Assuming the table is typed per name: it is `Record<string, FieldTypeDef>`, so `TYPES.nope` is `undefined` at
  runtime, and a schema that names such a type throws.
