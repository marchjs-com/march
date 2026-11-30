`ListEditor` edits an array of strings in place: tags, allowed domains, steps of a checklist, answer options of a poll.
Each item is a row with its own text field, so the person can fix a typo where it is; a field under the list adds a new
item when they press Enter or the "Add" button; the row tools move items up and down (or drag them by a grip) and remove
them. Pasting several lines adds one item per line, which makes importing a list from a spreadsheet a single paste.

## When to use

- An ordered list of short texts the person writes: **ListEditor**.
- Picking several values from a known list: **MultiSelect** (chips, search) or **CheckboxGroup**.
- Pairs of key and value: **KeyValueEditor**; rows with several fields: **RecordListEditor**.
- A single block of text, one item per line, where order and editing per row do not matter: **Textarea**.

## How it works

The value is the array itself; every change writes a new array (`set([...])`), so a bound signal always receives a
fresh copy.

- **Adding.** Enter in the add field, or the Add button, appends the trimmed text. Empty text is ignored. Duplicates are
  skipped unless `unique={false}`. `max` caps the list: extra items are dropped and, when the list is full, the add
  field and button are disabled.
- **Pasting.** Several lines pasted into the add field add one item per non-empty line; pasted into a row they replace
  that row with the lines.
- **Editing.** Typing in a row writes the array at once. Leaving a row whose text is empty removes it.
- **Reordering.** The row tools have Move up / Move down buttons and a drag grip. While a row is dragged, the rows show
  the order the drop would make; the value changes once, on drop, and Escape cancels.
- **Field wiring.** Inside a `<Field>` the add field takes the field's id, `aria-invalid` and `aria-describedby`; the
  rows are kept outside the field context so the field's error is not repeated on each row.
- `disabled` or `readonly` hide the add line and the row tools and make the rows read-only.

## Props

- `value` / `bind:value` — `string[]`, default `[]`.
- `onChange` — `(items) => void`, called with the new array on every change.
- `placeholder` — placeholder (and fallback accessible name) of the add field, default "Add an item".
- `addLabel` — text of the add button, default "Add".
- `max` — most items.
- `unique` — skip items already in the list (default `true`).
- `sortable` — `false` removes the move buttons and the drag grip.
- `removable` — `false` removes the remove button (an emptied row is still removed on blur).
- `addable` — `false` removes the add line: the person edits only the existing items.
- `labels` — accessible names: `item(position)` (default "Item 2"), `drag`, `moveUp`, `moveDown`, `remove`.
- `icons` — `{ up, down, remove }`: content of the row buttons instead of the ↑ ↓ × icons.
- Common control props: `id`, `disabled`, `readonly`, `invalid`, `describedby`, `aria-label`, `onBlur`, `class`.

## Events

`onChange(items)` after an add, an edit, a paste, a move, a drop or a removal.

## Example

```tsx
import { ListEditor, Field } from "march/ui";
import { Icon, trash } from "march/icons";

function PollOptions() {
  let $options = ["Monday", "Wednesday"];
  return <div>
    <Field label="Answer options" help="Paste a list to add several at once" group>
      <ListEditor bind:value={$options} max={8} placeholder="Add an option" addLabel="Add option"
        icons={{ remove: () => <Icon of={trash} /> }} labels={{ item: (n) => `Option ${n}` }} />
    </Field>
    <p>{$options.length} of 8 options</p>
  </div>;
}
```

## Accessibility and keyboard

The editor is a `role="group"` labelled by its Field; each row's field is named "Item 1", "Item 2"… (or your
`labels.item`), and each row button says what it does ("Move up", "Move down", "Remove"). A move button is disabled,
not hidden, on the first / last row. The drag grip is for pointer, touch and pen and is hidden from screen readers; the
keyboard reorders with the move buttons. Enter in the add field adds without submitting the surrounding form.

## Common mistakes

- Mutating the bound array (`$tags.push("x")`): the editor does not see it; assign a new array.
- Expecting duplicate entries with the default settings: pass `unique={false}` to keep them.
- Relying on `max` to show an error: it silently stops adding; tell the person the limit (help text, a counter).
- Using `bind:value` with a list of objects: ListEditor stores strings; use RecordListEditor for objects.
