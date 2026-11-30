`JsonEditor` is a form field for editing JSON. People can type it as text, with a live "Invalid JSON at line 3, column 5"
message and a Format button, or switch to a tree where they edit values in place, add and remove keys and see each value's
type. Both views check the same optional JSON Schema and your own `validate` function. Use it for settings, feature
flags, API payloads and any configuration that people edit by hand.

## When to use

- A field whose value is a JSON document (an object, an array, any JSON value): **JsonEditor**.
- A fixed set of settings with known fields: build a form with **Form** and ordinary inputs; people make fewer mistakes.
- Just a list or key-value pairs: **ListEditor** or **KeyValueEditor**.
- Source code in some language, with highlighting: **CodeEditor**; JsonEditor is for JSON values only.
- Editing a JSON tree without the text view: **TreeEditor** (JsonEditor uses it for its tree view).

## How it works

The value is the parsed JSON (an object, array, number, string, boolean or `null`), not text. The component keeps the
text separately so that typing is never disturbed:

- Every change of the text is parsed. If it parses, `value` / `bind:value` / `onChange` get the parsed value. If it
  does not parse, they get the raw text (a string) until it is valid again, so your state always reflects what is in the
  box. Empty text gives `null`.
- A value that changes from outside is shown as formatted JSON (indent `indent`, default 2). Beware: a string that you
  set from outside is shown as it is (it is treated as raw text), not as a quoted JSON string.
- Messages appear under the text: "Invalid JSON at line L, column C: ..." for a syntax error; the first schema problem
  (its path, a colon and the problem, then "(+2 more)" when there are more) for a value that parses but breaks the `schema`; your `validate`
  message for a value that passes the schema. When all is well and `status` is not `false`, "Valid JSON" shows. The
  textarea gets `aria-invalid` and the message is linked with `aria-describedby`.
- The **Format** button rewrites the text with the current indent; it is disabled while the text is invalid and hidden when
  `format={false}` or the field is read only. Tab inserts two spaces unless `tabIndent={false}`.
- The view switcher (Text / Tree pill tabs) appears when more than one of `modes` is offered (default both). `mode` is the
  first view. The tree tab is marked disabled and explains itself ("Fix the JSON to see the tree") while the text is broken; the tree
  loads lazily the first time it is shown, so a text-only form stays small. Edits in the tree write back to the value and
  the text immediately.

## Props

- `value`, `bind:value`, `onChange` - the JSON value (default `null`).
- `mode`, `modes` - first view and offered views: `"text"`, `"tree"`.
- `schema` - a JSON Schema subset (type, properties, required, items, enum, min / max, pattern, format...) checked in
  both views; problems are listed in the text view and marked on tree rows.
- `validate(value)` - extra check: return a message string for a problem or `null`.
- `rows` - height of the text view in lines (default 8). `indent` - spaces for formatting (default 2). `expand` - tree
  levels open at the start (default 2).
- `format`, `status`, `tabIndent` - switch the Format button, the "Valid JSON" line and Tab indenting (default all on).
- `labels` - own texts: `text`, `tree`, `view`, `treeName`, `fixFirst`, `valid`, `format`, `invalid(line, column,
  message)` and `more(count)`.
- `disabled`, `readonly`, `required`, `name`, `id`, `class`, `aria-*`, `onFocus`, `onBlur` - the usual field props.

## Example

```tsx
import { JsonEditor } from "march/ui";

const schema = {
  type: "object",
  required: ["port"],
  properties: {
    port: { type: "number", minimum: 1, maximum: 65535 },
    host: { type: "string" },
  },
} as const;

export function ServerConfig() {
  let $config: unknown = { host: "localhost", port: 8080 };

  return (
    <div>
      <JsonEditor bind:value={$config} schema={schema} mode="tree" rows={10} />
      <pre>{JSON.stringify($config)}</pre>
    </div>
  );
}
```

## Accessibility and keyboard

The text view is a Textarea (monospace, spellcheck off) whose message is announced as a status and tied to it with
`aria-describedby`. The Text / Tree switcher is a tab list; the panel is a labelled tab panel. The tree view is a labelled
tree with its own keyboard navigation (see TreeEditor). In the text view Tab indents; turn `tabIndent` off
if Tab should move focus out of the field.

## Common mistakes

- Treating `value` as text: it is the parsed value, and while the text is invalid it is the raw string, so check
  `typeof` before using it as an object, or rely on `validate` and the message.
- Expecting a schema failure to block `onChange`: it does not; the value is still emitted and the message is shown. Check
  the value yourself before saving.
- Setting a JSON string value from outside and expecting quotes: it is shown as raw text.
