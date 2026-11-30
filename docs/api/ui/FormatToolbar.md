`FormatToolbar` is the formatting bar of a text editor: a row of icon buttons for bold, italic, links, lists, undo and so
on, grouped by separators. It does not format anything itself; when a button is pressed it calls `onTool("bold")` and your
editor applies the format. RichTextEditor and MarkdownEditor are built on it, and you can put it above your own editor
for the same look, labels, shortcut hints and keyboard behaviour.

## When to use

- You write a custom editor (a textarea, a contenteditable, a canvas of text) and need a standard toolbar.
- You want a complete editor: **RichTextEditor** (formatted, Markdown value) or **MarkdownEditor** (shows the Markdown);
  they already include it.
- A toolbar of arbitrary actions (not text formatting): **Toolbar** with **IconButton**s; FormatToolbar is specific to the
  fixed list of formatting tools.
- The frame around the editor and the bar: **EditorFrame**; put the toolbar in its `head`.

## How it works

The bar is built once from a toolbar of IconButtons, separated by dividers. `tools` lists what to show, in order (default
FORMAT_TOOLS; `"|"` is a separator) and is read once, so create a new bar to change the list. Each tool has a built-in icon,
a translated name (see formatToolName) and, for some, a shortcut.

- `onTool(tool)` is called on click. The buttons do not take focus when pressed with the mouse, so the text selection of
  your editor stays and your handler can apply the format to it.
- `pressed` marks tools that can be "on": an object of accessors by tool name (`{ bold: () => $isBold }`). A pressed tool
  gets `aria-pressed` and the pressed look; others are plain buttons. Update the accessors from your editor's selection.
- `disabled` is `true` to disable the whole bar (or an accessor), or a function `(tool) => boolean` for single tools
  (disable "undo" while the history is empty).
- `labels` renames tools (`{ bold: "Strong" }`); `name(tool)` does the same as a live function and wins over `labels`;
  `label` names the toolbar itself (default "Formatting"). `icons` replaces an icon with an icon, text or node (`false` draws
  no icon; the button keeps its accessible name).
- `keys` sets the `aria-keyshortcuts` of a tool (FORMAT_KEYS fill in the standard ones; `false` removes one). With
  `hints`, the tooltip shows the shortcut as well ("Bold (Ctrl+B)"). The shortcuts only describe; bind them with
  formatShortcut().
- `size` is `"xs"`, `"sm"` (default) or `"md"`.
- `attrs(tool)` adds attributes to one button (`aria-haspopup`, `aria-expanded`, `ref`, a class), which is how a host
  opens a link panel from the link button.
- `prefix` is for hosts that keep their own class names: with `"m-mde"` the parts also get `m-mde-toolbar`, `m-mde-tool`
  and so on.

## Example

```tsx
import { FormatToolbar, formatShortcut } from "march/ui";

export function Notes() {
  let $bold = false;
  let $italic = false;

  const exec = (tool: string) => {
    if (tool === "bold") $bold = !$bold;
    if (tool === "italic") $italic = !$italic;
  };

  return (
    <div>
      <FormatToolbar
        tools={["bold", "italic", "|", "ul", "ol"]}
        onTool={exec}
        pressed={{ bold: () => $bold, italic: () => $italic }}
        hints
      />
      <div
        contenteditable
        on:keydown={(e: KeyboardEvent) => {
          const tool = formatShortcut(e); // the same shortcuts as FORMAT_KEYS
          if (tool) { e.preventDefault(); exec(tool); }
        }}
      />
    </div>
  );
}
```

## Accessibility and keyboard

The bar is a labelled toolbar with a single Tab stop: Tab enters it, ArrowLeft and ArrowRight move between buttons, Tab
leaves. Every button has an accessible name (the tool name, translated) and `aria-keyshortcuts` where there is a shortcut.
Toggle tools expose `aria-pressed`.

## Common mistakes

- Changing `tools` after creation and expecting an update: the list is read once.
- Expecting the buttons to format text: they only call `onTool`.
- Using it with `pressed` values that never change: read your editor's current format in the accessor, so the look follows
  the caret.
