`KeyValueEditor` edits an object as a list of rows, each with a key field and a value field: HTTP headers,
environment variables, labels on a resource, metadata, per-plan limits. The person adds a row, types a key and a value,
and removes rows they no longer need; you get back a plain object (`{ region: "eu", tier: "pro" }`). Rows keep the
order they were typed in, a row with an empty key is left out of the object, and a key that appears twice is flagged
on its row so the person sees why one of them is ignored.

## When to use

- A free-form map of names to values the person defines: **KeyValueEditor**.
- A plain list of strings (tags, e-mail addresses): **ListEditor**.
- Rows with more than two fields (name, role, e-mail): **RecordListEditor** or a form inside a list.
- A fixed set of known keys: ordinary fields (TextInput, NumberInput) in a Form, one per key.
- Showing (not editing) key / value pairs: **KeyValue** / a description list.

## How it works

The component keeps its own list of `[key, value]` rows and turns it into an object every time a row changes:

- Keys are trimmed; an empty key is skipped; when a key repeats, the first row wins and the later ones get a
  "Duplicate key" alert and `aria-invalid` on their key field.
- Values are strings. With `numbers`, a value that is a number when read with `Number()` (`"12"`, `"3.5"`) is stored
  as a number; an empty value stays `""`.
- When the bound value is changed from outside (a different object), the rows are rebuilt from it; your own edits do
  not rebuild them, so focus and caret stay put while typing.
- "Add row" appends an empty row; it becomes part of the value once it has a key.
- Each row is two `TextInput`s and a `RowTools` with only the remove tool (no reordering). The rows' inputs sit outside
  the Field context, so the enclosing Field's id goes to the first key field and its error is not copied to every row.
- `disabled` or `readonly` hide the remove and add buttons and make the fields read-only.

## Props

- `value` / `bind:value` — `Record<string, string | number>`, default `{}`.
- `onChange` — `(object) => void`, called with the new object on every edit.
- `keyPlaceholder` / `valuePlaceholder` — placeholders of the fields (default "Key" / "Value").
- `numbers` — numeric-looking values become numbers.
- `labels` — `{ key, value, remove, add, duplicate }`: the fields' accessible names (also the default placeholders),
  the remove button's name, the add button's text ("Add row") and the duplicate message ("Duplicate key").
- `removable` — `false` removes each row's remove button (default shown).
- `addable` — `false` removes the "Add row" button; with both off the person fills in a fixed set of rows.
- `removeIcon` — content of the remove button instead of "×".
- Common control props: `id`, `disabled`, `readonly`, `labelledby`, `onBlur`, `class` (on the `role="group"` root).

## Events

`onChange(object)` after every change of a key or value, after a row is removed, and never for an added empty row.

## Example

```tsx
import { KeyValueEditor, Field, Button } from "march/ui";

function WebhookHeaders(props: { headers: Record<string, string>; save: (h: Record<string, string | number>) => void }) {
  let $headers: Record<string, string | number> = { ...props.headers };
  return <form on:submit|prevent={() => props.save($headers)}>
    {/* group: the label names the whole editor, not a single input */}
    <Field label="Request headers" help="Sent with every delivery" group>
      <KeyValueEditor bind:value={$headers} keyPlaceholder="Header" valuePlaceholder="Value"
        labels={{ add: "Add header" }} />
    </Field>
    <Button type="submit" variant="primary">Save</Button>
  </form>;
}
```

## Accessibility and keyboard

The editor is a `role="group"` labelled by its Field (`aria-labelledby`). Every key field is named "Key" and every
value field "Value" (or your `labels`), so a screen reader user hears which column they are in. A duplicate key sets
`aria-invalid` and shows a `role="alert"` message under its row. Tab moves key → value → remove → next row; the add
button comes last.

## Common mistakes

- Expecting duplicate keys to merge: only the first row with a key is kept; the others are flagged, not stored.
- Mutating the bound object (`$headers.x = "1"`): the editor does not see it; assign a new object.
- Expecting an empty new row in the value: a row counts only once it has a key.
- Using it for a known schema (always `host`, `port`): use separate labelled fields so each value gets its own check.
