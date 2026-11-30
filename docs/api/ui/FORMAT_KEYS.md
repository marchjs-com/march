`FORMAT_KEYS` is a table that says which keyboard shortcut belongs to which formatting tool: `bold` is `"Control+B"`,
`italic` is `"Control+I"`, and so on. FormatToolbar writes these strings into each button's `aria-keyshortcuts`, so screen
readers and tools can tell people what a button's shortcut is. It is a small constant for editor authors; app code rarely
touches it.

## When to use

- You build an editor on FormatToolbar and want the same shortcut hints in your own help text or tooltip.
- You pair it with **formatShortcut()**, which does the reverse (from a key press to a tool name), to show a shortcut list
  that is always in step with what really works.
- You want a different shortcut for a tool: do not edit this table; give FormatToolbar a `keys` prop
  (`keys={{ bold: "Control+Shift+B" }}`, or `false` to remove one).

## How it works

It is a plain object (`Partial<Record<FormatTool, string>>`) keyed by tool name. The values use the `aria-keyshortcuts`
syntax with `Control` standing for the platform's main modifier: Ctrl on Windows and Linux, Cmd on macOS (isMod() in the
key handler accepts either). The built-in entries are:

| Tool | Shortcut |
|---|---|
| `bold` | Control+B |
| `italic` | Control+I |
| `strike` | Control+Shift+X |
| `code` | Control+E |
| `link` | Control+K |
| `ol` | Control+Shift+7 |
| `ul` | Control+Shift+8 |
| `quote` | Control+Shift+9 |

Other tools (headings, undo, task list...) have no entry here; undo and redo have their own keys handled by the editor.
With FormatToolbar's `hints` prop, the tooltip shows the entry with `Control` replaced by the platform's own key label
("Bold (Ctrl+B)" or "Bold (⌘B)"). The table only describes shortcuts; binding them is the editor's job, which is what
`formatShortcut()` is for.

## Example

```tsx
import { FORMAT_KEYS, formatToolName, type FormatTool } from "march/ui";

// A cheat sheet that stays in sync with the toolbar.
export function ShortcutHelp() {
  const rows = Object.entries(FORMAT_KEYS) as [FormatTool, string][];
  return (
    <ul>
      <For each={rows}>
        {(row) => <li>{formatToolName(row()[0])}: <kbd>{row()[1].replace("Control", "Ctrl")}</kbd></li>}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Changing the table to rebind a key: it is shared by all toolbars, and the actual key handler is `formatShortcut()`, not
  this table. Use `keys` on the toolbar for the hint and your own key handler for behaviour.
- Assuming it lists every shortcut of RichTextEditor: heading shortcuts (Alt+0 / 2 / 3) and undo / redo are not here.
