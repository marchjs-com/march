`prompt()` asks the person for one text value in a small modal dialog (a new name, a link, a short note) and resolves
with the typed string, or `null` when they cancel. It replaces the browser's `window.prompt` with a themed, translated
dialog that has a labelled field, optional validation with an error message under the field, and a multi-line mode.

## When to use

- One text value, asked at the moment an action needs it (Rename, Add link, Save as): **prompt()**.
- Only a yes / no answer: **confirm()**. A justification for an audited action, with a minimum length and optional
  purpose list: **askReason()**.
- Several fields, or a value that is not text (a date, a choice): build a form in **openDialog()** or a **Dialog**.
- A value the person edits in place on the page (a title in a header): an inline field, not a dialog.

## How it works

`prompt` is built on `openDialog` (size `sm`). The body has your optional `message`, then a `Field` holding a
`TextInput` (or a `Textarea` when `multiline`), and the field gets the initial focus. Pressing OK, or Enter in a
single-line field (Ctrl+Enter / Cmd+Enter in a multi-line one), runs `validate(value)`: if it returns a message, that
message shows under the field and the dialog stays open; otherwise the promise resolves with the value. Typing clears
the error. Cancel, Escape, the scrim and the × resolve `null`. The value is returned as typed: it is not trimmed.

## Parameters

All optional, in one object:

- `title` — heading (default "Enter a value", translated).
- `message` — a paragraph above the field.
- `label` — the field's label. Give one, or the field has only the dialog title as context.
- `value` — the initial text (default `""`); for Rename, pass the current name.
- `placeholder` — placeholder of the input.
- `validate(value)` — returns an error message (`string`) or `null` / `undefined` when the value is valid.
- `multiline` — `true`: a 3-row textarea; Enter adds a line, Ctrl+Enter / Cmd+Enter submits. Default `false`.
- `ok` / `cancel` — button labels (default "OK" / "Cancel").
- `dialog` — the look of the dialog: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Returns

`Promise<string | null>`: the text when confirmed, `null` when cancelled. An empty string is a valid answer unless your
`validate` rejects it.

## Example

```tsx
import { prompt, Button } from "march/ui";

function RenameBoard(props: { name: string; rename: (name: string) => void; taken: (name: string) => boolean }) {
  const onRename = async () => {
    const name = await prompt({
      title: "Rename board",
      label: "Board name",
      value: props.name,
      ok: "Rename",
      // runs on OK / Enter; a returned string is shown under the field
      validate: (v) => !v.trim() ? "Give the board a name." : props.taken(v.trim()) ? "That name is taken." : null,
    });
    if (name != null) props.rename(name.trim());
  };
  return <Button variant="ghost" on:click={onRename}>Rename</Button>;
}
```

## Accessibility and keyboard

The field is labelled by `label` and its error is linked to it by the `Field`, so screen readers announce both. Focus
starts in the field; Tab reaches Cancel and OK; Escape cancels; focus returns to the opener.

## Common mistakes

- Testing `if (!name)`: an empty string and `null` both fail. Use `name != null` to tell "cancelled" from "empty".
- Expecting the value to be trimmed: trim it yourself (and in `validate`).
- Validating after the dialog closed and opening it again: return the message from `validate` so the person fixes it
  in place.
