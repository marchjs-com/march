`BLOCKS` is the set of tag names the sanitizer treats as block-level: elements that stand on their own line (paragraphs,
headings, lists, quotes, code blocks, tables, sections) as opposed to inline text and emphasis. `normalizeBlocks` uses it
to decide what to wrap in a `<p>` and what to keep. It is an internal constant, exported so editors that share the
rules can use the same list.

## When to use

- You write editor code that must agree with `normalizeBlocks` on what counts as a block (for example, to check whether
  a pasted node is block-level).
- In ordinary app code you do not need it; use `normalizeBlocks(root)` itself.

## How it works

A `Set<string>` of lower-case names: `p`, `h1`–`h6`, `blockquote`, `ul`, `ol`, `pre`, `hr`, `div`, `li`, `table`,
`section`, `article`, `header`, `footer`, `figure`. Test with `BLOCKS.has(el.tagName.toLowerCase())`.

Being in the set does not mean the element survives `normalizeBlocks` unchanged: `div`, `section`, `article`, `header`,
`footer`, `figure` and `table` are flattened (their children are processed instead), and a stray `li` is wrapped in a
`ul`. `h5` / `h6` are in the set because pasted content may contain them, even though the rich text schema renames them to
`h4`. Everything not in the set (text, `strong`, `a`, `code`, `span`, `br`…) is inline and gets collected into paragraphs.

## Example

```ts
import { BLOCKS, parseHtml } from "march/dom/sanitize";

const isBlock = (n: Node): boolean => n.nodeType === 1 && BLOCKS.has((n as Element).tagName.toLowerCase());

const frag = parseHtml("<h2>Title</h2>text <b>bold</b>");
Array.from(frag.childNodes).map(isBlock); // [true, false, false]
```

## Common mistakes

- Mutating the set: it is shared by every sanitizer in the page. Copy it (`new Set(BLOCKS)`) for your own variant.
- Comparing with upper-case `tagName`: the names are lower-case.
