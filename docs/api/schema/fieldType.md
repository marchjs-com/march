`fieldType(name, def)` teaches schemas a new kind of field. The built-in types cover text, numbers, dates, picks, lists
and so on; when your app has its own kind of value (an IBAN, a licence plate, a phone number in a fixed format, a
list of records), you describe it once here and then use its name as `type` in any `schema()`. The schema then coerces,
validates and formats that field the same way it does for the built-ins, and a `<Form>` or `<Table>` built from the
schema picks it up.

## When to use

- A value with its own cleaning and checking rule that you use in more than one place: register a **fieldType**.
- A rule for one field only: use that field's `validate(value, values)` or `pattern` option; no new type needed.
- A different input control for an existing type (a slider for a number): set `control` on the field, or register the
  control with `registerInput`; a field type only describes data, not what is drawn.

## How it works

`fieldType` puts your definition in the shared `TYPES` table (the same table the built-ins live in), so register
before you call `schema()`: a schema that names an unknown type throws when it is created. Registering a name that
exists replaces it, built-ins included, for every schema made afterwards. Nothing is returned.

`def` is a `Partial<FieldTypeDef>`; missing parts get these defaults: `coerce` returns the value unchanged, `empty` is
`null`. The parts:

- `coerce(value, field)` — turns raw input (usually a string from an input or the URL) into the typed value. It runs on
  every parse and validation, so it must accept anything and never throw.
- `empty` — the value `defaults()` gives when the field has no `default`. Arrays and objects are copied each time.
- `check(value, field)` — returns an error message, or `null`. It runs only for a non-empty value, after `coerce`;
  emptiness and `required` are handled by the schema before it. The field (with all its options) is the second
  argument, so a type can read its own options.
- `format(field)` — how a `<Table>` column displays the value: a pipe name or `[pipe, ...args]`.
- `hidden` — a flag on the definition (the built-in `password` and `hidden` types set it). `schema()` reads it: a field of
  such a type gets no table column, the same as a field with its own `hidden` option or `column: false`.

A custom type is drawn with a text input unless you register a component for it with `registerInput("iban", IbanInput)`
(from `march/forms`) or set `control` on the field.

## Example

```ts
import { schema, fieldType } from "march/schema";

// a plate such as "34 abc 123": cleaned on input, checked after
fieldType("plate", {
  coerce: (v) => String(v ?? "").toUpperCase().replace(/\s+/g, " ").trim(),
  empty: "",
  check: (v: string) => (/^\d{2} [A-Z]{1,3} \d{2,4}$/.test(v) ? null : "Use the format 34 ABC 123"),
});

const Vehicle = schema({
  plate: { type: "plate", required: true, label: "Licence plate" },
  owner: "text",
});

Vehicle.validate({ plate: "34 abc 123", owner: "Ada" }).ok; // true
Vehicle.validate({ plate: "hello" }).errors.plate;           // "Use the format 34 ABC 123"
```

## Common mistakes

- Registering after the schema was created: the schema has already thrown for the unknown type. Register at module
  load, before the schemas.
- Doing the empty check in `check`: it never sees empty values. Use `required` on the field.
- A `coerce` that throws on odd input (`value.trim()` on `undefined`): inputs, URLs and JSON all feed it, so guard for
  `null` and non-strings.
- Returning `false` or `undefined` from `check` to mean "invalid": return a message string; `null` means valid.
