`schema()` describes one kind of record (a product, a user, a settings page) once, as a plain object: which fields it has,
what type each one is, which are required, what the limits are. From that single description March gives you everything
that otherwise gets written three times: the default values, coercion of raw input into typed values, validation with
readable messages, the columns of a `<Table>` and the fields of a `<Form>`. It also gives you the TypeScript type of the
record, so the form, the table and your save function cannot drift apart.

## When to use

- A form, an editable table or an API payload for the same record: describe the record with **schema** and pass it to
  `<Form schema={…}>` and `<Table schema={…}>`.
- A single input with one rule ("is this an email?"): you do not need a schema; use the input's own props.
- Rules that depend on several fields at once ("end date after start date"): still a schema, with the whole-record
  `validate` option (below).
- A field type that does not exist yet (an IBAN, a licence plate): register it first with **fieldType**, then use its
  name as `type`.

## How it works

`schema(spec, opts?)` runs once and returns a plain object. Nothing in it is reactive; it only holds the normalized
fields and pure functions. A spec maps a field name to its options, or to just a type name (`tags: "list"`). Each field is
normalized: `type` defaults to `"text"`, `label` defaults to the title-cased name (`unitPrice` becomes "Unit price").
An unknown `type` throws at once, with the list of known types, so a typo fails at startup and not in front of a user.

Field options: `type`, `label`, `required` (and `requiredMessage`), `min` / `max` (the value for numbers, the length for
text and lists), `minLength` / `maxLength`, `pattern` (a RegExp, with `patternMessage`), `mask` (a `march/mask` mask: the
input formats with it and validation checks it), `options` (for `pick` / `multi`: values or `{ value, label, hint }`, or a
function returning them), `default` (a value or a function called each time), `help`, `placeholder`, `readonly`,
`hidden`, `column` (`false` hides the table column, an object overrides it), `format`, `currency`, `httpsOnly` (urls),
`validate(value, values)` (your own rule: return a message or null) and `when(values)` (a conditional field). Unknown
extra keys are kept, so custom field types and editors can read their own options.

## Returns

The schema object:

- `fields`, `field(name)`, `names()` — the normalized fields, one by name, and the names in order.
- `defaults()` — a new record: each field's `default` (a function is called), else the type's empty value (`""` for
  text, `null` for numbers, dates and picks, `false` for bool, `[]` for lists). A fresh array or object each call.
- `parse(values)` — coerces raw input (what inputs and URLs give you: strings) into typed values. Only the keys that are
  present are returned; keys that are not fields are dropped. `"1.234,50"` and `"1,234.50"` both become `1234.5`.
- `validateField(name, value, values?)` — the message for one field, or `null`.
- `validate(values)` — validates every field and returns `{ ok, errors, values }`: `errors` maps field name to message,
  `values` is the parsed record.
- `columns(overrides?)` — column definitions for `<Table>`: key, label, type, format, sortable, filter kind, options and
  alignment, taken from each field. `overrides` is `{ fieldName: { …column options } }`.
- `pick(…names)`, `omit(…names)`, `extend(more)` — new schemas derived from this one (a create form with fewer fields, a
  superset for an admin screen). They keep the whole-record `validate`.
- `isActive(name, values)` — whether a conditional field (`when`) is currently active.

The second argument `{ validate(values) }` is a whole-record check run after the field checks. It receives the parsed
values and returns extra errors by field name (or nothing); those errors replace the field's own.

## Validation order

For one field, the first problem wins. A readonly field, or a field whose `when` returns false, is skipped and never
fails. An empty value (`null`, `""`, an empty list) passes unless `required` is set (message: `requiredMessage` or "This
field is required"). Otherwise the checks run in this order: not a number / not a valid date, the type's own check
(email shape, whole number, `HH:MM`, `#RRGGBB`…), `min` / `max`, `minLength` / `maxLength`, `pattern`, the `mask`, and
finally your `validate`. Messages go through `t`, so they follow the active language.

## Example

```ts
import { schema, type Infer } from "march/schema";

const Product = schema({
  title: { type: "text", required: true, max: 80 },
  price: { type: "money", currency: "USD", min: 0 },
  // `as const` keeps "draft" | "live" as a literal union in the type
  status: { type: "pick", options: ["draft", "live"] as const, default: "draft" },
  discount: { type: "percent", when: (v) => v.status === "live" },
  tags: "list",
}, {
  // whole-record rule: return errors by field name
  validate: (v) => (v.status === "live" && !v.price ? { price: "A live product needs a price" } : undefined),
});

type ProductValues = Infer<typeof Product>;

Product.defaults();                                     // { title: "", price: null, status: "draft", discount: null, tags: [] }
Product.validate({ title: "", price: "-3" });           // { ok: false, errors: { title: "This field is required", price: "Must be at least 0" }, … }
Product.columns({ title: { pin: "left" } });            // ready for <Table columns={…}>
const Quick = Product.pick("title", "price");           // a smaller schema for a quick-add dialog
```

```tsx
import { Form } from "march/ui";
import { Table } from "march/table";

<Form schema={Product} onSubmit={(v: ProductValues) => save(v)} />
<Table schema={Product} rows={$products} />
```

## Common mistakes

- Forgetting `as const` on `options`: the field's type becomes `string | null` instead of the literal union.
- Expecting `validate()` to fill in defaults: it only parses the keys you pass. Use `{ ...Product.defaults(), ...input }`.
- Putting a rule that needs two fields into a field's `validate`: use `when` for conditional fields or the whole-record
  `validate` for relations.
- Using `required` on `bool`: `false` is a value, not empty, so it always passes.
- Reading `min` / `max` as value limits on text: for text and lists they limit the length.
