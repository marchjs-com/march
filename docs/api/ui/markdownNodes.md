`markdownNodes(source, options)` turns Markdown text into real DOM elements (a list of `<h1>`, `<p>`, `<ul>`, `<pre>`…),
without ever building an HTML string. Because nothing goes through `innerHTML`, text from users cannot inject scripts or
markup: HTML in the source is shown as plain text, links pass `isSafeLink`, and images must be `https`. It is the engine
behind the `Markdown` component; call it yourself when you need the elements as values.

## When to use

- Showing Markdown on a page: the **Markdown** component (`<Markdown source={text} />`) wraps this function and gives
  the content a styled container; use it first.
- Getting the nodes to place in your own element, to measure, or to insert into something that is not a March
  component: `markdownNodes`.
- Rendering trusted HTML or full CommonMark (tables, footnotes): this is a small, safe subset; use a
  dedicated renderer for that.

## How it works

It reads the text line by line (Windows line endings are normalised) and builds, in order of priority:

- fenced code blocks ` ``` lang ` → `<pre><code class="language-lang">`;
- headings `#` to `######`, horizontal rules (`---`, `***`, `___`), block quotes (`>`, rendered recursively);
- bullet lists (`-`, `*`, `+`) and numbered lists (`1.` or `1)`; a list that starts at another number gets `start`),
  task items (`- [x] done` get a disabled checkbox inside a label);
- paragraphs: consecutive lines joined with a space; two trailing spaces or a backslash make a line break.

Inside text it understands `` `code` ``, `**bold**` / `__bold__`, `*italic*` / `_italic_`, `~~strike~~`, `[text](url)`,
`<https://…>`, `![alt](https://…)`, backslash escapes and mentions `[@Deniz](mention:u1)` (becomes
`<span class="m-mention" data-mention="u1">`).

Safety rules: `<script>` or any HTML in the source is text. A link whose address fails `isSafeLink` is drawn as plain
text, not a link. Links get `rel="noopener noreferrer nofollow"`; images are lazy-loaded and only `https://` ones are
drawn (otherwise the alt text is shown).

## Parameters

- `source` — the Markdown; anything is converted to text (`null` is empty).
- `options.images` — draw `https` images (default `true`).
- `options.newTab` — open `http(s)` links in a new tab (default `true`).
- `options.headingOffset` — added to heading levels, up to `h6`: `1` makes `#` an `<h2>`; useful when the page already has an `<h1>`.

## Returns

An `Element[]`: the block elements, in order. Empty for empty text.

## Example

```tsx
import { markdownNodes } from "march/ui";

function Release(props: { notes: string }) {
  // the notes are written by users: no HTML gets through, links are checked
  const body = () => markdownNodes(props.notes, { headingOffset: 1, newTab: false });
  return <article class="release">
    <h1>Release notes</h1>
    {body()}
  </article>;
}
```

## Common mistakes

- Expecting raw HTML inside the Markdown to work: it is shown as literal text on purpose.
- Writing tables: they stay text. Lists nest: a list indented under an item (by two spaces or more, bullet or numbered, any
  depth) becomes that item's own list.
- Calling `markdownNodes` once and inserting the same elements twice: an element can live in one place only. Call it
  again, or use `<Markdown>`, which updates when `source` changes.
