`CommandToolbar` renders a group of buttons, one per command, picked from the command registry. Instead of listing buttons
by hand, you say which commands belong in the bar (by id, by group or by a filter) and the toolbar builds a
`CommandButton` for each. Because the list is reactive, a command registered later appears, and a command the user is
not permitted to run is left out.

## When to use

- An editor or page toolbar whose actions are already commands: Save, Undo, Redo, Share.
- A bar that should follow a group (`{ group: "Edit" }`) as commands are added to it.
- For a single command, use `CommandButton`. For items inside a menu, use `commandItems()`. For a toolbar that collapses
  extra items into an overflow menu, use `OverflowToolbar` with `commandBinding()`.

## How it works

It reads `pickCommands(pick)`, which is reactive and already filters out commands the user may not see, then renders a
`ButtonGroup` (a labelled group of buttons) with one `CommandButton` per command, passing `size` and `iconOnly`. Each button
keeps its own busy, disabled and tooltip behaviour. The group's `aria-label` is `label`, or the translated word "Toolbar"
when you give none.

`pick` can be:

- an array of ids: the buttons appear in that order; ids that are not registered (or not permitted) are skipped;
- `{ group: "Edit" }`: every visible command whose `group` is that name, in registration order;
- a function `(command) => boolean`: a filter over all visible commands.

## Props

- `pick` (required): which commands, as above.
- `label` (string, default `"Toolbar"`, translated): the toolbar's `aria-label`.
- `iconOnly` (boolean, default false): show only icons; the titles become tooltips and accessible names.
- `size` (`"sm" | "md" | "lg"`, default `"sm"`): button size.

## Example

```tsx
import { CommandToolbar } from "march/managers/command/ui";

function EditorBar() {
  return (
    <div>
      {/* Fixed order, icons with tooltips like "Save (Ctrl+S)" */}
      <CommandToolbar pick={["doc.save", "edit.undo", "edit.redo"]} iconOnly label="Document" />

      {/* Everything registered in the "Format" group, with text labels */}
      <CommandToolbar pick={{ group: "Format" }} size="md" />

      {/* A filter: only the danger commands */}
      <CommandToolbar pick={(c) => !!c.spec.danger} />
    </div>
  );
}
```

## Accessibility and keyboard

The group is exposed as a labelled toolbar of real buttons, so Tab reaches each one and Enter or Space activates it.
Give the toolbar a meaningful `label` when a page has more than one. Shortcuts are shown in tooltips but are only
active after `bindCommandKeys()`.

## Common mistakes

- Using an id list and expecting a missing command to leave a gap or an error: it is silently skipped.
- Forgetting `iconOnly` with icon-less commands: an icon-only button without an icon is empty; give commands an `icon`.
- Rebuilding `pick` on every render with a new inline function: it works, but it re-filters each time; keep the filter
  stable when the list is long.
