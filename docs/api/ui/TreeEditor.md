`TreeEditor` lets a person edit any JSON value as an expandable tree instead of a block of text. Every object, list and
value is a row: you rename keys, change values in place, flip true / false with a switch, convert a value to another type,
add, duplicate and delete rows, search, and undo. If you give it a JSON Schema, rows that break it are marked with the
reason. You bind a value (an object, a list, a number…) and receive a new value after every edit.

## When to use

- A settings, config or form-definition object that people should edit without writing JSON by hand.
- You want field-level validation messages next to the data.
- If the JSON is large text that people paste and diff, use **JsonEditor** (the text view; it shows the same messages). To
  show a tree read-only, set `readonly`.
- For a fixed form of known fields, build a normal form with inputs; the tree is for open-ended structures.

## How it works

The value is plain JSON and is never mutated: each edit builds a new value with `updateAt`, `removeAt`, `insertAfter`
and the other path helpers, and writes it back through `bind:value` / `onChange`. Signals in your code therefore
see one clean change per action.

- The tree is flattened into rows. Rows are keyed, so an edit redraws only the rows it touched; a true / false switch
  flips in place.
- Rows are addressed by their JSON pointer (`pointer`). The first `expand` levels start open; the person opens and
  closes the rest and the editor remembers it.
- Every row shows: the key (double-click to rename in an object, an index in a list), a type badge, and the value
  (double-click text or numbers to edit; a switch for true / false; "3 items" or "2 fields" for containers). The badge
  opens a menu to change the type with `convert`, which keeps what it can (`"42"` becomes `42`). A number field that is not a
  number, or a key that is empty or taken, is refused and the row flashes.
- Validation runs on every change: `schema` through `validateJson`, plus your `validate`. Problems appear under their row,
  the bar shows "Valid" or "N problems", and `onValidate` gets the list.
- Search filters to matching keys and values (ignoring case and accents), shows their parents and opens everything.
- Each edit is one step of the editor's own undo history. Pass your own
  history to share undo with other editors.
- When `readonly` or `disabled`, nothing can be edited and the actions and undo buttons are hidden.

## Props

- `value` / `bind:value` — any JSON value. Default `null`, which is a single `null` row you can convert; start with `{}` or
  `[]` when people should add entries. `onChange(next)` fires on every edit.
- `schema` — the supported JSON Schema subset: `type`, `properties`, `required`, `additionalProperties`, `items`,
  `minItems`, `maxItems`, `enum`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `format`. A `description`
  becomes the tooltip of the value.
- `validate` — `(value) => JsonError[]`: extra checks, each `{ path, message }`. `onValidate(errors)` receives every result.
- `expand` — how many levels start open, default `2`.
- `search` — the search box, default `true`. `status` — the Valid / problems badge, default `true`. `typeBadges` — the type
  badge on rows, default `true` (the T key still opens the type menu).
- `history` — `true` (default) uses an own undo history, `false` disables undo, an `UndoStack` shares one.
- `actions` — `true` (default: add, duplicate, delete), `false`, or a list of the ones to keep, for example `["add", "delete"]`.
  Their keys follow.
- `label` — the accessible name of the tree and the name of the root row (default "root"). `labels` — your own texts (`root`,
  `search`, `valid`, `problems(n)`, `noMatches`, `undo`, `redo`, `key`, `valueName(key)`, `emptyText`, `items(n)`,
  `fields(n)`, `addInside`, `addAfter`, `duplicate`, `delete`, `changeType`, `typeOf(kind)`, `kinds`).
- `disabled`, `readonly`, `class` (on the wrapper).

## Example

```tsx
import { Button, TreeEditor, type JsonSchema } from "march/ui";

const schema: JsonSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", minLength: 1, description: "Shown in the header" },
    retries: { type: "integer", minimum: 0, maximum: 10 },
    servers: { type: "array", items: { type: "string", format: "uri" } },
  },
};

function ConfigPage() {
  let $config: unknown = { name: "", retries: 3, servers: ["https://a.example"] };
  let $problems = 0;

  return <div>
    <TreeEditor
      bind:value={$config}
      schema={schema}
      label="App config"
      expand={1}
      onValidate={(errors) => { $problems = errors.length; }}
    />
    <Button variant="primary" disabled={$problems > 0} on:click={() => save($config)}>Save</Button>
  </div>;
}
declare function save(v: unknown): void;
```

## Accessibility and keyboard

The tree has the `tree` role, one `treeitem` per row (with level, expanded and selected state) and a single Tab stop;
focus moves inside with the arrows. Up, Down, Home, End move; Right opens or enters, Left closes or goes to the parent
(mirrored in right-to-left layouts); Enter edits the value, toggles true / false or opens a container; F2 renames a key; T
opens the type menu; + or Insert adds; Delete removes; Ctrl+Z and Ctrl+Shift+Z undo and redo. Invalid rows have
`aria-invalid` and their message as the description, and the status is a live region.

## Common mistakes

- Mutating the object you passed (`config.name = "x"`): the editor will not see it. Assign a new value.
- Expecting the schema to cover the whole standard: `$ref`, `oneOf`, `allOf` are ignored.
- Treating a valid-looking result as server-safe: validate on the server too.
- Starting with the default `null` and wondering why "add" does nothing: the root `null` row has nothing to add into;
  start with `{}` or `[]`.
