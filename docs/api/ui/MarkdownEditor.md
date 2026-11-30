`MarkdownEditor` lets a person write Markdown and see the result. The value it edits is the Markdown **source text** (a
string); next to the text area it can show a live preview, or switch to a rich-text view that edits the same value with
buttons and no visible syntax. Use it for comments, posts, README fields, notes and CMS bodies: anywhere you store
Markdown but cannot expect everybody to remember the syntax.

## When to use

- Content that you store and render as Markdown (a post body, a knowledge-base article): **MarkdownEditor**.
- People who never want to see syntax and you store HTML or a document tree: **RichTextEditor** (the editor's "Rich
  text" view also uses it, and converts back to Markdown).
- Source code or any non-prose text: **CodeEditor**.
- A one-line or plain multi-line field with no formatting: **TextInput** / **Textarea**.
- Just showing Markdown that already exists: render it with the Markdown helpers (the preview here uses
  `markdownNodes`), not an editor.

## How it works

The control follows the usual March value model: `bind:value={$md}`, a signal, a live `value` with `onChange`, or an
initial `value`. Typing in the textarea sets the value on every keystroke.

- **Views.** `write` (the textarea), `preview` (the rendered Markdown), `split` (both side by side in a resizable
  splitter, scrolling together unless `syncScroll={false}`) and `rich` (a `RichTextEditor` over the same value, loaded
  the first time it is opened). A pill tab strip switches them; `views` chooses which are offered and in which order
  (default all four; one view hides the strip). `view` is the first view and is read once; the older `preview="split"`
  has the same effect.
- **Parsing is on demand.** The preview is rendered only while it is visible, so typing in the write view does not
  parse Markdown on each key.
- **Toolbar and shortcuts.** The toolbar (hidden in the preview and rich views) writes syntax into the text:
  headings 2 and 3, bold, italic, strike, inline code, link, bullet / numbered / task lists, quote and code block. It
  wraps the selection or the word under the caret, and applies again to remove the marks. Each edit goes through the
  browser's own undo stack, so Ctrl+Z works as in any text field. Enter continues a list, Tab and Shift+Tab indent
  and outdent list lines.
- **Paste.** Pasting from a web page or an office app (HTML on the clipboard) is converted to Markdown; pasting code
  or plain text stays as it is.
- **Footer.** Word count and reading time (`stats`), and a syntax reminder (`hint`, not shown in the rich view).

## Props

- `value`, `bind:value`, `onChange` — the Markdown string (default `""`).
- `rows` — height of the source in lines (default 10). `placeholder` — text of the empty source.
- `view`, `views`, `preview` — see Views. `split` — the source pane's share in the split view, 0 to 1 (default 0.5).
- `toolbar` — `true` (default), `false`, or an array of tools in order: `"h2"`, `"h3"`, `"bold"`, `"italic"`,
  `"strike"`, `"code"`, `"link"`, `"ul"`, `"ol"`, `"task"`, `"quote"`, `"codeblock"`, with `"|"` as a separator.
- `icons` — your own icon per tool. `stats`, `hint`, `syncScroll` — footer counts, syntax hint, linked scrolling (all
  default true).
- `labels` — own texts: the view names, `view`, `formatting`, `tools` (a name per tool), `source`, `resize`, `hint`,
  and the functions `words(count)` and `minutes(count)`.
- `readonly`, `disabled`, `aria-label`, `class`, `m:color` — common props. A readonly editor still shows the preview.

## Example

```tsx
import { MarkdownEditor } from "march/ui";
import { Button } from "march/ui";

function PostForm(props: { save: (md: string) => Promise<void> }) {
  let $body = "## Hello\n\nWrite **something**.";
  let $busy = false;
  const save = async () => {
    $busy = true;
    try { await props.save($body); } finally { $busy = false; }
  };
  return <form on:submit={(e: Event) => { e.preventDefault(); void save(); }}>
    {/* the value is the Markdown source; "split" shows source and result together */}
    <MarkdownEditor bind:value={$body} view="split" rows={14} placeholder="Write your post…" />
    <Button type="submit" variant="primary" loading={$busy}>Publish</Button>
  </form>;
}
```

## Accessibility and keyboard

The text area is a labelled multi-line textbox ("Markdown source", or your `aria-label`); the view switcher is a tab
list with a tab panel; the preview is a focusable region. Shortcuts follow the platform (Ctrl or Cmd): bold, italic and
the other tools use the same keys as the rich-text toolbar. Tab indents the lines when the selection is in a list and
moves focus on as usual elsewhere.

## Common mistakes

- Expecting `view` to follow a signal: it only sets the first view. The person's own choice is not stored by the
  component.
- Putting the stored value into `innerHTML`: it is Markdown, not HTML. Render it with `markdownNodes`, which builds DOM
  nodes and shows any HTML in the source as plain text.
- Setting `views={["rich"]}` and expecting plain Markdown back unchanged: the rich view re-serializes the value, so
  spacing and syntax variants may be normalized when it is edited.
