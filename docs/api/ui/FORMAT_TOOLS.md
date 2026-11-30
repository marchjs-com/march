`FORMAT_TOOLS` is the list of tools FormatToolbar shows when you do not give it a `tools` prop: bold, italic, strikethrough,
inline code, link, a separator, bulleted list, numbered list, quote, a separator, undo and redo. The `"|"` entries draw
vertical dividers between groups.

## When to use

- You want the default bar with small changes: copy this array, edit the copy and pass it as `tools`.
- You build an editor on FormatToolbar and want to know what it offers without `tools`.
- For RichTextEditor's own default (it has headings, emoji and a code block too), see **DEFAULT_TOOLS**: they are two
  different lists.

## How it works

It is a read-only array of `FormatTool` names and `"|"`. FormatToolbar reads `tools` once when the bar is created
(`props.tools ?? FORMAT_TOOLS`), so a changed list needs a new bar. Every name is one of `"paragraph"`, `"h2"`, `"h3"`,
`"bold"`, `"italic"`, `"strike"`, `"code"`, `"link"`, `"emoji"`, `"ul"`, `"ol"`, `"task"`, `"quote"`, `"codeblock"`,
`"undo"` and `"redo"`; the default uses only some of them (no headings, emoji, task list or code block). The bar reports a
press as `onTool(name)`; applying the format is up to your editor.

## Example

```tsx
import { FormatToolbar, FORMAT_TOOLS, type FormatTool } from "march/ui";

// The default tools plus headings in front.
const tools: (FormatTool | "|")[] = ["h2", "h3", "|", ...FORMAT_TOOLS];

export function Bar() {
  return <FormatToolbar tools={tools} onTool={(tool) => console.log("pressed", tool)} />;
}
```

## Common mistakes

- Pushing onto `FORMAT_TOOLS`: it is shared. Spread it into a new array.
- Expecting a pressed look from the list alone: toggles such as bold need the `pressed` prop of FormatToolbar.
- Adding a tool name that your editor does not handle: the button appears and `onTool` fires, but nothing happens unless
  you implement it.
