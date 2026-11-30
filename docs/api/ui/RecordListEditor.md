`RecordListEditor` edits a list of small objects ("records") inside a form: carriers with a name and a URL, invoice
lines with a quantity and a price, contacts with a name and a phone. Each record is one row with a labelled input per
field; the person can add rows, remove them and drag them into order. You describe the record's fields once, in a
sub-schema, and the editor draws the right input for each field and validates every row.

## When to use

- A field whose value is an array of objects with a few fields each: `type: "records"` in a schema, or the component on
  its own.
- A list of plain values (tags, emails): **ListEditor**.
- Free key / value pairs: **KeyValueEditor**.
- A long list with many columns, sorting and filtering: a **Table** with an edit form.

## How it works

It is a form control, so it works with `bind:value`, a signal as `value`, or `value` + `onChange` (see `model`). The
value is an array of objects.

- `fields` is a **sub-schema**: an object like `{ name: { type: "text", required: true }, url: "url" }`, or a schema.
  For each field in it the editor asks `inputFor` for the right component and gives it the field's options (`min`,
  `max`, `options`…), a compact label and its own error line.
- Rows are validated field by field as they change; an empty optional field shows no error. In a schema, the
  `records` type also validates every row on submit and reports the first problem as "Row 2: Name: <message>".
- **Add** appends a new row made from the sub-schema's defaults, overridden by `blank` (an object, or a function so
  each row gets fresh values such as an id). The button is disabled when `max` rows exist.
- Each row has tools to move it (drag the grip, or the up / down buttons) and remove it, unless turned off.
- A field with a `when` condition is shown only when it returns true for that row's values; `hidden` fields are not
  drawn but are kept in the value.
- With `readonly`, there are no add button and no tools; with `disabled`, controls are disabled.
- The fields are laid out in a grid; `cols` sets how many per line (default: as many as there are fields, up to 6).

## Props

- `fields` — the sub-schema (object or schema).
- `value`, `setValue`, `onChange` — the array of records (see `model`); `bind:value` is easiest.
- `blank` — values of a new row (object or function), added to the schema defaults.
- `max` — most rows allowed.
- `addLabel` — text of the add button (default "Add row").
- `removable` — show the remove button (default true).
- `sortable` — show the move controls (default true).
- `cols` — fields per line.
- `readonly`, `disabled`, `class` — as for every control; it also takes `id`, `labelledby` and `aria-label` like other
  controls.

## Example

```tsx
import { RecordListEditor, Form, useForm } from "march/ui";

function Shipping() {
  let $carriers = [{ name: "Aras", url: "https://araskargo.com.tr" }];
  return <RecordListEditor
    bind:value={$carriers}
    aria-label="Carriers"
    fields={{
      name: { type: "text", label: "Name", required: true },
      url: { type: "url", label: "Tracking URL" },
      active: { type: "bool", label: "Active", default: true },
    }}
    blank={() => ({ name: "", url: "" })}
    max={5}
    addLabel="Add carrier"
  />;
}
```

In a schema: `carriers: { type: "records", label: "Carriers", fields: { name: { type: "text", required: true } } }`; the
form then draws this editor for it.

## Accessibility and keyboard

The editor is a `group` named by its label or `aria-label`; each row is a list item. Every input has its own label. The
add and remove buttons are real buttons; moving rows works with the keyboard through the up / down buttons as well as
dragging.

## Common mistakes

- Forgetting a name for the group: give the Field a label or an `aria-label`, otherwise the group has no accessible name.
- Mutating `value` rows in place: the editor writes new arrays and new row objects; update your state by assigning a new
  array.
- Using `blank` with an object that holds an array: every new row shares it. Return a fresh object from a function.
