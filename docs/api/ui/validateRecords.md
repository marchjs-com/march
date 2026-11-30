`validateRecords(list, fields)` checks a list of records (objects) against a sub-schema and tells you the **first**
problem as a readable sentence, or `null` when everything is valid. It is the check behind the `records` field type
(the table-like `RecordListEditor`, where each row is an object such as a carrier with a name and a URL), exported so you
can run the same check on data that is not in a form.

## When to use

- You edit or import a list of objects (carriers, order lines, contacts) and need one message to show above it: **validateRecords**.
- A schema field of type `"records"` inside a form: you do not need it; the form calls it for you as part of
  validation.
- Validating one object: use the schema's own `validate` (`schema.validate(values)`), which returns every error per
  field.
- Needing every error of every row: loop over the rows with `schema.validate(row)` yourself.

## How it works

`fields` is the schema of **one row**: a schema spec object (`{ name: { type: "text", required: true }, url: "url" }`) or a
`schema()`; a spec is turned into a schema on each call, so build a `schema()` once if you call it often. For each row in
order (`null` / `undefined` rows count as `{}`), the row is validated against the schema. At the first row that fails,
the function takes the first error of that row and returns

`Row 2: Tracking URL: Enter a valid https:// address`

that is the 1-based row number, the field's **label** (or its name when it has none) and the message, put together with
the translatable template ``t`Row ${n}: ${label}: ${message}` ``. Rows after the first bad one are not checked.
`null` or `undefined` for the list means no rows, so the result is `null`.

## Parameters

- `list` — the records, or `null` / `undefined`.
- `fields` — the row schema: a spec object or a schema.

## Returns

A string (the first problem) or `null` when every row is valid.

## Example

```tsx
import { validateRecords } from "march/ui";
import { schema } from "march/schema";

const Carrier = schema({
  name: { type: "text", required: true, label: "Name" },
  url: { type: "url", label: "Tracking URL" },
});

export function CarrierImport(props: { rows: { name: string; url?: string }[]; onConfirm(): void }) {
  // a live message: re-evaluated whenever props.rows changes
  const problem = () => validateRecords(props.rows, Carrier);
  return <div>
    {() => problem() && <p role="alert" class="error">{problem()}</p>}
    <button disabled={() => problem() !== null} on:click={props.onConfirm}>Import {() => props.rows.length} carriers</button>
  </div>;
}
// validateRecords([{ name: "DHL" }, { name: "" }], Carrier) === "Row 2: Name: This field is required"
```

## Common mistakes

- Treating `null` as a failure: `null` means valid.
- Passing the whole object schema instead of the row schema: `fields` describes one record, not the list.
- Expecting all errors: only the first is returned; use the schema for per-field details.
- Showing "Row 1" to people who count from zero: rows are numbered from 1.
