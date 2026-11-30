`CommandButton` is a `Button` that is wired to a registered command by its id. You do not write the click handler, the
loading spinner or the disabled logic: the button runs the command, shows a spinner while the command is running, is
disabled when the command cannot run right now, and disappears when the user is not permitted to run it. Use it so a
command ("doc.save") looks and behaves the same in every place that offers it.

## When to use

- A button, in any layout, for an action that is already a command (`command({ id: "doc.save", ... })`).
- When the same action also lives in a menu, a palette or a shortcut, so its title, icon, availability and busy state stay
  in one place.
- For a row of command buttons, use `CommandToolbar`. For a menu entry, use `commandItems()` or `commandMenuItem()`.
  For a one-off action that is not a command, use a plain `Button`.

## How it works

The button looks the command up by `command` (the id) in the registry on every change, so a command registered later makes
the button appear, and a replaced command (same id) takes over. If the command is missing or the user lacks its `can`
permission, nothing is rendered (`null`).

What follows the command:

- Label: `props.children`, else the command's title (a string or a reactive function, translated by the command).
  With `iconOnly` no label is rendered; the title becomes the tooltip and the `aria-label` instead.
- Icon: the command's `icon`.
- `loading`: true while the command runs (`busy()`). Unless the command has `concurrency: "parallel"`, a busy command is
  also not enabled, so repeated clicks do not stack.
- `disabled`: true when the command's `enabled(...args)` is false (its `when` returned false, or it is busy).
- Tooltip (`title`): the title plus the formatted shortcut, for example `Save (Ctrl+S)`; `aria-keyshortcuts` is set from
  the shortcut.
- Look: `variant` defaults to `danger` for a command marked `danger`, otherwise to Button's own default.

A click runs `command.run(...args)`. A failed or rejected command never throws into the click: the command reports its own
error.

## Props

- `command` (string, required): the command id.
- `args` (unknown[], default `[]`): passed to the command's `run` and to its `when` and enabled checks.
- `variant` (`"primary" | "secondary" | "ghost" | "danger" | "dark"`): Button look; see above for the default.
- `size` (`"sm" | "md" | "lg"`): Button size, Button's default when omitted.
- `iconOnly` (boolean): show only the icon.
- `children`: replaces the command's title as the visible text.

## Example

```tsx
import { command } from "march/managers/command";
import { CommandButton } from "march/managers/command/ui";

let $dirty = true;

command({
  id: "doc.save",
  title: "Save",
  shortcut: "mod+s",
  when: () => $dirty,                    // disabled while nothing changed
  run: async () => { await saveDocument(); $dirty = false; }, // spinner while this runs
});

function Header() {
  return (
    <div>
      <CommandButton command="doc.save" variant="primary" />
      <CommandButton command="doc.delete" args={[docId]} iconOnly />
    </div>
  );
}
```

## Accessibility and keyboard

It is a real `<button>`, so Enter and Space work. The shortcut is announced through `aria-keyshortcuts`, but the button
does not listen for it: call `bindCommandKeys()` once to make shortcuts work. In `iconOnly` mode the title is the
accessible name.

## Common mistakes

- A wrong id: the button renders nothing and no error is shown. Check the id when a button is missing.
- Expecting the shortcut to fire without `bindCommandKeys()`.
- Passing a click handler: use the command's `run` instead; `CommandButton` has no `on:click` of its own.
