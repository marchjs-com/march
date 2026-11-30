`toMarkdown()` writes a DOM tree as Markdown text. It converts the rich text subset (paragraphs, headings, quotes, lists,
code blocks, links, emphasis, mention chips) into the Markdown that rich text editors keep as their value, so what a
person edits visually can be stored, searched, diffed and rendered again by March's Markdown renderer.

## When to use

- Reading the value of a rich text editor, or turning pasted HTML into Markdown: `toMarkdown(normalizeBlocks(parseHtml(html)))`.
- Showing the document source next to its visual editor.
- For rendering Markdown into DOM, use the Markdown renderer in `march/forms`; this is the opposite direction.

## How it works

`toMarkdown(root)` converts each **child** of `root` into one block and joins non-empty blocks with a blank line.
`root` is expected to hold blocks (run `normalizeBlocks` first for messy input).

- Headings `h1`–`h6` become `#`…`######`; `hr` becomes `---`; `pre` becomes a fenced block, with the language taken from a
  `language-xxx` class on its `code` child.
- `blockquote` prefixes each line with `> ` (nested blocks are converted first); `ul` / `ol` become `- ` / `1. ` items
  (an `ol`'s `start` is respected). Task items (`data-task="x"`, or a checked checkbox) become `[x]` / `[ ]`.
- Inline: `strong` / `b` → `**`, `em` / `i` → `*`, `s` / `del` → `~~`, `code` → backticks, `br` → a backslash line break,
  `a` → `[text](href)` only when the address passes `isSafeLink` (otherwise just the text), `img` → `![alt](src)` only for
  `https://` sources. A mention chip `<span data-mention="u1">@Deniz</span>` becomes `[@Deniz](mention:u1)`, which the
  Markdown renderer turns back into a chip.
- Text is escaped (`\ ` * _ [ ] ~` and block starters such as `# ` or `- ` at a line start) so literal characters do not
  become formatting. Spaces around emphasis are moved outside the markers (`**bold** ` not `** bold **`).
- Unknown elements contribute their inline content; input elements are skipped.

## Parameters

- `root` — the node whose children are the blocks.

## Returns

A Markdown string; empty when there is nothing to write.

## Example

```ts
import { toMarkdown } from "march/dom/to-markdown";
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

const html = "<h2>Release</h2><p>Now <b>faster</b>, see <a href=\"https://march.dev\">docs</a>.</p><ul><li>one</li><li>two</li></ul>";
const md = toMarkdown(normalizeBlocks(parseHtml(html)));
// "## Release\n\nNow **faster**, see [docs](https://march.dev).\n\n- one\n- two"
```

## Common mistakes

- Passing the element you want converted instead of its container: only the **children** of `root` are written.
- Unsanitised input: unsafe links are dropped, but run `parseHtml` first for pasted HTML, so structure is also clean.
- Expecting tables or colours to survive: Markdown here covers the rich text subset only.
