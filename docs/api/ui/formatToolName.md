`formatToolName(tool)` returns the human name of a formatting tool in the current language: `"bold"` becomes "Bold",
`"h2"` becomes "Heading 2", `"codeblock"` becomes "Code block". FormatToolbar uses it as the accessible label and tooltip
of each button; use it when your own UI names the same tools (a menu, a help list, a command palette entry).

## When to use

- You show a tool's name next to its shortcut or in a menu and want the same wording and translation as the toolbar.
- You build labels for assistive technology around an editor ("Bold is on").
- You want your own wording: give FormatToolbar `labels` or `name`, or write the text yourself; this function only
  returns the built-in names.

## How it works

The names live in a table keyed by `FormatTool`, written with March's translation tags. The call reads the current
language each time, so a name returned after the language changes is in the new language (call it inside the code that
renders, not once at module load, if the language can change). The built-in names are Paragraph, Heading 2, Heading 3,
Bold, Italic, Strikethrough, Inline code, Link, Emoji, Bulleted list, Numbered list, Task list, Quote, Code block, Undo and
Redo, with Turkish translations built in. The function is pure apart from reading the language.

## Parameters

- `tool` - a `FormatTool` name. The separator `"|"` is not a tool.

## Returns

The translated name as a string.

## Example

```tsx
import { formatToolName, FORMAT_KEYS, type FormatTool } from "march/ui";

// A line of help text: "Bold: Control+B".
export function Hint(props: { tool: FormatTool }) {
  return <small>{formatToolName(props.tool)}: {FORMAT_KEYS[props.tool] ?? "no shortcut"}</small>;
}
```

## Common mistakes

- Passing `"|"` or a name that is not a `FormatTool`: only the listed tools have names.
- Storing the result in a constant at module load in an app that changes language: call it where you render.
