`sample(schema, doc, fake, key?)` produces example data for one JSON schema (a description of a value's shape, as used in
OpenAPI): an object with fields, an array of items, a string with a format, and so on. It is what `fromOpenApi()` calls
for every response that has a schema but no example. You rarely call it yourself; use it to preview what a schema will
produce or to fill your own handlers from a contract.

## When to use

- Hand-written mock handlers that should still follow a schema from your OpenAPI document.
- A quick look at the generated data of one schema, in a test or a story.
- For a whole document use `fromOpenApi(doc)`; for plain made-up rows use `fake()` directly.

## How it works

It walks the schema and returns the first rule that applies, in this order:

1. `$ref` — follows `#/components/schemas/Name` in `doc` and continues with that schema.
2. `example`; then `oneOf` / `anyOf` (the first branch is used); then `allOf` (every part is generated and the objects are
   merged into one); then `enum` (one value picked); then `default`.
3. By `type`: `array` gives 3 to 6 items built from `items`; `object` builds each of its `properties`; `integer` uses
   `minimum` / `maximum` (default 1 to 1000); `number` the same with two decimals (0 to 1000); `boolean` is random.
4. Anything else is treated as a string, chosen by `format` or by the property name `key`: `email` format or a key
   containing "email" gives an e-mail; `date` and `date-time` give dates; `uuid` format or the key `id` gives an id; a
   key containing "name" gives a person's name; otherwise two words.

Nesting stops after 6 levels and returns `null` (this protects against recursive schemas). A missing schema gives `null`.
The values come from the `Fake` you pass, so a seeded `fake()` gives the same data every time.

## Parameters

- `schema` — the JSON schema object (or `undefined`).
- `doc` — the OpenAPI document, needed to resolve `$ref` (it may be `undefined` for a schema without references).
- `fake` — a `Fake` (from `fake(seed)` or `req.fake` in a handler).
- `key` — the property name, used for the string heuristics; leave empty at the top level. Internal `depth` is not
  yours to set.

## Returns

The generated value (any JSON-safe type).

## Example

```ts
import { sample, fake } from "march/net/mock";

const doc = {
  components: { schemas: { User: {
    type: "object",
    properties: { id: { type: "string" }, name: { type: "string" }, email: { type: "string", format: "email" }, age: { type: "integer", minimum: 18, maximum: 65 } },
  } } },
};

const f = fake(11);
const user = sample({ $ref: "#/components/schemas/User" }, doc, f);
// { id: "1abc12", name: "Sam Reed", email: "kai.hart@example.com", age: 41 }  (same values on every run)
```

## Common mistakes

- Passing no `doc`, or one that lacks the referenced schema: the `$ref` resolves to nothing and gives `null`. Pass the whole document.
- Expecting `required`, `pattern` or `minLength` to be honoured: they are ignored. `oneOf` / `anyOf` give only the first branch.
- Reusing one `Fake` and expecting the same result twice: the stream advances; make a new `fake(seed)` per call.
