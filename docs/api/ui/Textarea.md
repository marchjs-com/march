`Textarea` is the field for text that spans several lines: a description, a comment, a bio, a JSON snippet, a list of
addresses. It renders a native `<textarea>` with the theme's frame and focus ring, and by default it grows with what is
typed, so the person never has to scroll inside a small box. It shares the value model and Field wiring of the other
March text fields, and adds two options for technical text: a monospace face (`mono`) and a Tab key that indents
instead of leaving the field (`tabIndent`).

## When to use

- Free text of more than one line: **Textarea**.
- One line (a name, a title): **TextInput**.
- Code with syntax colours, line numbers and search: **CodeEditor**, not a textarea.
- Formatted text (bold, links, lists): a rich text editor.
- A list where each line is an item the person edits on its own: **ListEditor**.

## How it works

The component runs once and returns the `<textarea>` element.

- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; default `""`. Each keystroke writes
  the text. Outside changes update the element only when the text differs, so the caret does not jump.
- **Growing.** With `autosize` (default `true`) the height is reset and set to the content's scroll height after every
  input and every outside change. `rows` (default `3`) is the starting height. `autosize={false}` keeps the height fixed
  and the textarea scrolls.
- **Tab indent.** With `tabIndent` (`true` = two spaces, or a number of spaces) Tab inserts spaces at the caret (or in
  place of the selection) and writes the value. Shift+Tab still moves focus back; pressing Escape first lets the next
  Tab leave the field, so keyboard users are never trapped. `readonly` turns the indenting off.
- `onKeyDown` runs before the indent; call `preventDefault()` in it to handle Tab yourself.
- Inside a `<Field>` the id, label, `aria-invalid` and `aria-describedby` come from the field.

## Props

- `value` / `bind:value` — `string`, default `""`; `onChange(text)` on every change.
- `rows` — starting height in lines, default `3`.
- `autosize` — grow with the content, default `true`.
- `mono` — monospace text for code, JSON, logs.
- `tabIndent` — `true` (two spaces) or a number of spaces.
- `placeholder`, `maxLength`, `minLength`, `spellcheck`, `autocomplete`, `autofocus`, `readonly` — passed to the
  textarea.
- `onKeyDown` — key handler, before the indent. `ref` — `(el) => void` with the element.
- Common control props: `id`, `name`, `disabled`, `required`, `invalid`, `describedby`, `aria-label`, `onFocus`,
  `onBlur`, `class`.

## Events

`onChange(text)` on every keystroke and every indent; `onKeyDown(e)`, `onFocus(e)`, `onBlur(e)`.

## Example

```tsx
import { Textarea, Field } from "march/ui";

function ProfileAbout() {
  let $about = "";
  let $config = '{\n  "theme": "dark"\n}';
  const $valid = (() => { try { JSON.parse($config); return true; } catch { return false; } })();
  return <div>
    {/* the help line counts characters live */}
    <Field label="About you" help={`${$about.length} / 280`}>
      <Textarea bind:value={$about} rows={3} maxLength={280} placeholder="A few words about your work" />
    </Field>
    {/* code-like text: monospace, Tab indents (Escape, then Tab, leaves), no spell check */}
    <Field label="Settings (JSON)" error={$valid ? null : "This is not valid JSON"} help="Press Escape, then Tab, to leave">
      <Textarea bind:value={$config} mono tabIndent rows={6} spellcheck={false} />
    </Field>
  </div>;
}
```

## Accessibility and keyboard

A native `<textarea>` labelled by its Field (or `aria-label`), with errors tied through `aria-invalid` and
`aria-describedby`. Growing never moves focus or the caret. With `tabIndent` Tab no longer leaves the field: Shift+Tab
still moves back, and Escape followed by Tab moves on. Say so near the field (a help text), because keyboard users
expect Tab to leave.

## Common mistakes

- Setting a fixed `height` in CSS while `autosize` is on: the inline height set after each input wins; turn
  `autosize` off for a fixed box.
- Turning on `tabIndent` for prose: people expect Tab to move to the next field; keep it for code-like text.
- Using `maxLength` without telling the person: typing simply stops; show a counter in the Field's help.
- Rendering the value as HTML to keep line breaks: show it as text with `white-space: pre-wrap` instead.
