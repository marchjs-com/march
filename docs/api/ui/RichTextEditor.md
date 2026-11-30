`RichTextEditor` is a writing box where people format text as they type: headings, bold, italic, lists, quotes, links,
code, @mentions and :emoji. They see the formatted result (not Markdown symbols), but the value your app stores is
Markdown, a plain string that is easy to save, search, diff and render later. Use it for comments, posts, notes and
descriptions where a plain textarea is too bare and a full page editor is too much.

## When to use

- Formatted user text that you keep as Markdown: comments, messages, task descriptions, bios.
- People who know Markdown and want to see its symbols and edit the source: use **MarkdownEditor**.
- Plain text only: **Textarea**. Chat-style input with attachments and send button: **ChatComposer**.
- A structured document (blocks, tables, images, collaboration): that is a different kind of editor; this one keeps a
  small subset on purpose.

## How it works

The editing area is a `contenteditable` element whose children are blocks: paragraph, heading 2, heading 3, quote, bulleted
and numbered lists, code block and rule. The editor manipulates that DOM directly and converts it to Markdown whenever
it changes (`value`, `bind:value` and `onChange` receive the Markdown string). A value that changes from the outside
(you set `$text`) is parsed back into the editor.

- Only a small, safe subset exists: bold, italic, strikethrough, inline code, links and mention chips. Text that people
  paste is cleaned through March's allowlist (no scripts, styles or unknown elements); pasted HTML becomes this
  subset and pasted text that looks like Markdown is interpreted. Images are not supported.
- While typing, Markdown shortcuts transform the line: `# ` and `## ` for headings, `- ` or `* ` for a list, `1. ` for a
  numbered list, `> ` for a quote and three backticks plus a space for a code block. Turn that off with `shortcuts={false}`.
- Typing `@` opens a list of `mentions` (an array, or a function `(query) => items | Promise` for a server search). A picked
  mention becomes a non-editable chip, stored in Markdown as `[@Name](mention:id)`. Typing `:` opens emoji suggestions
  (`emoji={false}` turns them off, an array replaces the built-in set).
- Undo and redo have their own history, one step per typing burst or action; `history` lets you share one with the rest of
  the app. The toolbar's pressed look follows the format at the caret.
- The foot shows a word and character count and a hint about `@` and `:`; `counter={false}` removes the whole foot,
  `hint={false}` only the hint.
- The frame (border, focus ring, bars) comes from EditorFrame and the buttons from FormatToolbar.

## Props

- `value`, `bind:value`, `onChange` - the Markdown string (default empty).
- `placeholder` - shown while the editor is empty.
- `toolbar` - `true` (default: DEFAULT_TOOLS), `false` for none (keyboard shortcuts still work) or an array of tool names;
  `"|"` draws a separator. `toolIcons` replaces an icon, `labels.tools` renames a button.
- `mentions`, `emoji`, `shortcuts` - see above.
- `rows` - minimum height in lines (default 6); the area grows with its content.
- `counter`, `hint` - the foot.
- `history` - an undo stack to record into (create one with `undoStack()`); default: the editor's own.
- `api` - called once with `{ focus, markdown, setMarkdown, insert, exec, undo, redo, history }` to drive the editor from
  outside (an AI assistant button, a template picker). `setMarkdown` is one undo step.
- `labels` - every text (editor name, toolbar, link panel, suggestions, count); defaults are translated.
- `disabled`, `readonly`, `required`, `name`, `id`, `aria-*`, `onFocus`, `onBlur`, `class` - the usual form-control props.

## Example

```tsx
import { RichTextEditor } from "march/ui";
import { Markdown } from "march/forms";

const team = [
  { id: "u1", label: "Deniz Aydin", hint: "Design" },
  { id: "u2", label: "Mert Kaya", hint: "Engineering" },
];

export function CommentBox() {
  let $text = "";
  let $api: { insert(md: string): void } | undefined;

  return (
    <div>
      <RichTextEditor
        bind:value={$text}
        mentions={team}
        placeholder="Write a comment..."
        api={(a) => ($api = a)}
      />
      <button on:click={() => $api?.insert("**Done** ")}>Insert text</button>
      {/* The stored value is Markdown: render it with Markdown */}
      <Markdown source={$text} />
    </div>
  );
}
```

## Accessibility and keyboard

The writing area has `role="textbox"`, `aria-multiline` and an accessible name ("Rich text editor", or your `aria-label`);
it is one Tab stop and honours `aria-invalid` and `aria-describedby`. The toolbar is a labelled toolbar with one Tab stop and arrow
keys inside it; each button has a name and shortcut (`aria-keyshortcuts`). Shortcuts: Ctrl/Cmd+B bold, I italic, E code,
K link, Shift+X strikethrough, Shift+7 / 8 / 9 numbered list, bulleted list, quote, Alt+0 / 2 / 3 paragraph or heading, and
the undo and redo keys. In the suggestion list ArrowUp / ArrowDown move, Enter or Tab pick and Escape closes it; the editor
announces the open list and the highlighted option.

## Common mistakes

- Storing or comparing HTML: the value is Markdown. To display it, render it with `Markdown`.
- Expecting every Markdown feature: tables and images are not part of the subset.
- Giving `mentions` a function and returning slowly without a query limit: it runs on every keystroke after `@`.
- Setting `value` on every keystroke from a stale copy: use `bind:value` so the editor and your state do not fight.
