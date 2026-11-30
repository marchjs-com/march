`confirm()` asks the person a yes / no question in a small modal dialog and resolves `true` when they press the OK
button, `false` otherwise. It replaces the browser's `window.confirm` with a dialog that matches your theme, is
translated, does not block the JavaScript thread, and can mark a destructive action in red. Use it with `await` right
before the action it guards.

## When to use

- Before an action that is hard to undo (delete a project, revoke a key, leave unsaved changes): **confirm()**.
- When the action can be undone easily, prefer doing it and offering Undo in a **toast()** with an `action`: fewer
  interruptions.
- When you also need a value (a new name): **prompt()**; when an audited action needs a written reason:
  **askReason()**.
- When the question needs custom content (a list of affected items, a checkbox): **openDialog()**.

## How it works

`confirm` is built on `openDialog`: a dialog of size `sm` with `role="alertdialog"`, the message as a paragraph and two
footer buttons. OK resolves `true`; Cancel, Escape, a click on the scrim and the × resolve `false`. Focus goes to OK for
an ordinary question and to **Cancel** when `danger` is true, so a quick Enter press never confirms a destructive
action by accident. Line breaks (`\n`) in the message are kept.

## Parameters

`confirm(question)` takes either a string (used as the title) or an options object:

- `title` — the question in the head (default "Are you sure?", translated). A string or an accessor.
- `message` — an explanation below it (what will happen, what cannot be undone).
- `danger` — `true`: the OK button uses the `danger` variant and Cancel gets the initial focus. Default `false`.
- `ok` — label of the confirm button (default "OK"). Name the action instead: "Delete", "Revoke".
- `cancel` — label of the cancel button (default "Cancel").
- `dialog` — the look of the dialog itself: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Returns

`Promise<boolean>`: `true` only when the OK button was pressed.

## Example

```tsx
import { confirm, toast, Button } from "march/ui";

function DeleteProject(props: { name: string; remove: () => Promise<void> }) {
  const onDelete = async () => {
    const ok = await confirm({
      title: `Delete “${props.name}”?`,
      message: "All boards and files of this project are removed.\nThis cannot be undone.",
      danger: true,
      ok: "Delete project",
    });
    if (!ok) return;
    await props.remove();
    toast("Project deleted", { kind: "success" });
  };
  return <Button variant="danger" on:click={onDelete}>Delete project</Button>;
}
```

## Accessibility and keyboard

The dialog is an `alertdialog` named by its title. Tab moves between the two buttons, Enter or Space presses the
focused one, Escape answers `false`. Focus returns to the button that started it.

## Common mistakes

- Forgetting `await`: `if (confirm("Delete?"))` is always true because a `Promise` is truthy.
- Keeping the default "OK" label for a destructive action: a verb ("Delete", "Discard") tells the person what will
  happen.
- Asking for confirmation before every small change: offer Undo instead.
