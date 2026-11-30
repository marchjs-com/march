`validateJson(value, schema)` checks a JSON value against a JSON Schema and returns every problem it finds, each with the
path of the value it is about and a human-readable message. An empty list means "valid". It is a small validator for the
most common rules, not a full JSON Schema engine. `TreeEditor` runs it on every change to mark invalid rows and show its
"Valid / N problems" status, and the same messages appear in JsonEditor.

## When to use

- You edit or receive JSON (a config, a form definition) and want field-level messages to show next to the values.
- You already use `TreeEditor`: pass `schema`; you do not need to call this yourself unless you also want the list.
- For rules the schema cannot express, `TreeEditor` takes a `validate` function that returns the same `JsonError` shape.
- For anything that needs `$ref`, `oneOf`, `allOf`, `if/then` or `uniqueItems`, use a complete validator.

## Parameters

- `value` — the JSON value to check.
- `schema` — a `JsonSchema`, or `undefined` (no rules: no problems).
- `path` — the path of `value`, default `[]`. Used for recursion: errors of nested values get `path` + their own steps.
  Pass it only when you validate a part of a larger document and want absolute paths.

## Returns

An array of `{ path, message }`; `path` is a `JsonPath` (turn it into text with `pointer`). Checked keywords:

- `type` (one or a list; `"integer"` accepts whole numbers; `"number"` accepts any number). A wrong type gives one
  message and the other rules of that value are skipped.
- `enum` (values compared by their JSON text), `minimum` / `maximum` (inclusive).
- Text: `minLength` (1 reads "Cannot be empty"), `maxLength`, `pattern` (a regular expression with the `u` flag; an
  invalid pattern is not reported), `format` (`email`, `uri`, `date`, `date-time`: a simple shape check, not a calendar
  check; unknown formats are ignored).
- Lists: `minItems`, `maxItems`, and `items` applied to every element.
- Objects: `required` (checks the key exists), `properties`, and `additionalProperties` (`false` marks unlisted keys
  "Field not allowed here", a schema validates them). `description` is not a rule; it is a hint.

Messages are in English and translated to Turkish through March's i18n when that locale is active.

## Example

```ts
import { validateJson, pointer, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  required: ["name", "email"],
  properties: {
    name: { type: "string", minLength: 1 },
    email: { type: "string", format: "email" },
    age: { type: "integer", minimum: 0 },
  },
  additionalProperties: false,
};

const errors = validateJson({ name: "", email: "nope", age: -2, extra: 1 }, schema);
for (const e of errors) console.log(pointer(e.path) || "(root)", e.message);
// /name   Cannot be empty
// /email  Not a valid email
// /age    At least 0
// /extra  Field not allowed here
```

## Common mistakes

- Expecting unsupported keywords to fail: they are silently ignored, so the data counts as valid for them.
- Expecting `required` to reject empty text or `null`: it only checks that the key is present.
- Calling it on every keystroke of a very large document: the whole value is walked each time; debounce or validate
  the changed part with `path`.
- Reading `errors.length === 0` as "the data is safe": validate again on the server.
