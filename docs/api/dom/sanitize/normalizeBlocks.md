`normalizeBlocks()` tidies the children of an element into a clean list of blocks. Pasted or imported content is messy:
loose text next to paragraphs, `<div>` wrappers nested three deep, whitespace between tags, a `<p>` inside every list
item. After `normalizeBlocks`, the root holds only top-level blocks (paragraphs, headings, lists, quotes, code blocks,
rules), which is the shape rich text editors and `toMarkdown` expect.

## When to use

- After `parseHtml` or `sanitizeNode`, before inserting the nodes into an editor or converting them to Markdown.
- On an editor's root after a paste, to keep its structure regular.
- It does not remove dangerous content: sanitise first, then normalise.

## How it works

It edits `root` in place and returns it. Each child is looked at in order:

- **Inline nodes** (text, `strong`, `a`, `br`…) are collected into a run; when a block or the end is reached the run is
  wrapped in one `<p>`. Blank text at the edges of a run is trimmed, and a run of only whitespace produces nothing.
- **Containers** (`div`, `section`, `article`, `header`, `footer`, `figure`, `table`) are flattened: their children are
  processed as if they were direct children of the root.
- **Lists** (`ul`, `ol`): children that are not `li` get wrapped in an `li`, blank text is removed, and an empty list is
  dropped. A stray `li` outside a list gets its own `ul`.
- **`li` and `blockquote`** that contain blocks (a `<p>` per item, nested divs) are flattened into inline content with
  `<br>` between the former blocks.
- **Headings**: with `opts.topHeading` set, headings above that level are raised to it: `topHeading: 2` turns `h1` into
  `h2` (a page that already has its own `h1`).
- Other blocks (`p`, `pre`, `hr`, headings) are kept as they are.

## Parameters

- `root` — the element or fragment to tidy (modified in place).
- `opts.topHeading` — the highest heading level to allow (1–6). Headings with a smaller number are changed to it.

## Returns

`root`, the same object.

## Example

```ts
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

const frag = parseHtml("<div>Hello <b>world</b><div><h1>Title</h1></div></div>\n<ul><li><p>one</p><p>two</p></li></ul>");
normalizeBlocks(frag, { topHeading: 2 });
// <p>Hello <strong>world</strong></p>
// <h2>Title</h2>
// <ul><li>one<br>two</li></ul>
```

## Common mistakes

- Running it before sanitising: it does not strip scripts or attributes.
- Expecting it to preserve a `table`: tables are flattened to their content, because the rich text schema has no table.
- Calling it on every keystroke on a live editor: it rebuilds the children and moves the caret; use it after paste,
  import or drop.
