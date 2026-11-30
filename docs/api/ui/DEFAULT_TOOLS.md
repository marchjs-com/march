`DEFAULT_TOOLS` is the list of toolbar buttons RichTextEditor shows when you do not give it a `toolbar` prop, in order:
paragraph, heading 2, heading 3, bold, italic, strikethrough, inline code, link, emoji, bulleted list, numbered list, quote,
code block, undo and redo, with `"|"` entries that draw separators between the groups.

## When to use

- You want the default toolbar plus or minus a few buttons: start from this array, change a copy and pass it as `toolbar`.
- You show the default tools somewhere else (a settings page that lets people switch buttons on and off).
- You want the toolbar of a plain editor of your own: use **FORMAT_TOOLS** with **FormatToolbar**; that list is smaller
  (no headings, no emoji) and has its own tool names.

## How it works

It is a constant read-only array of `ToolName` strings. RichTextEditor reads it when `toolbar` is `true` or unset. A
toolbar you pass replaces it entirely, so spread the default when you only want to adjust it. `toolbar={false}` hides the
bar (keyboard shortcuts such as Ctrl+B still work). Entries are `"paragraph"`, `"h2"`, `"h3"`, `"bold"`, `"italic"`,
`"strike"`, `"code"`, `"link"`, `"emoji"`, `"ul"`, `"ol"`, `"quote"`, `"codeblock"`, `"undo"`, `"redo"` and `"|"`. The
`"emoji"` button is dropped automatically when you set `emoji={false}`.

## Example

```tsx
import { RichTextEditor, DEFAULT_TOOLS, type ToolName } from "march/ui";

// The default bar without strikethrough and the code block.
const tools: ToolName[] = DEFAULT_TOOLS.filter((t) => t !== "strike" && t !== "codeblock");

export function Comment() {
  let $text = "";
  return <RichTextEditor bind:value={$text} toolbar={tools} placeholder="Write a comment..." />;
}
```

## Common mistakes

- Pushing into `DEFAULT_TOOLS`: it is shared by every editor. Copy it first (`[...DEFAULT_TOOLS]`).
- Removing a tool and expecting its shortcut to stop working: the shortcut belongs to the editor, not the button; set
  `shortcuts={false}` for Markdown typing shortcuts, and hide the toolbar for button-only changes.
