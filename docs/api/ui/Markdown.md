`Markdown` shows Markdown text as formatted content: headings, paragraphs, lists, quotes, code blocks, links and
images. It is safe by construction: it never builds an HTML string, so text written by users (comments, descriptions,
chat messages) cannot inject scripts or markup. It is a small, fixed subset of Markdown, drawn with the theme's
typography inside a wrapper called `.m-markdown`.

## When to use

- Showing content that comes as Markdown: a README, a post body, release notes, help text.
- Letting people **write** Markdown: use **MarkdownEditor** (it has a toolbar and preview; its preview uses this
  component).
- Content that is already HTML you trust: render it with your own nodes; this component shows HTML tags as text.
- A plain paragraph with no formatting: just a `<p>`.
- You need the elements as values, not a wrapper: `markdownNodes()`.

## How it works

`Markdown` renders one `<div class="m-markdown">` and fills it from `markdownNodes()`. The text is the `source` prop or,
when there is none, a string child. The call sits inside a reactive function, so when `source` is a signal or getter the
content is redrawn when it changes.

What it understands: headings (`#` … `######`), paragraphs with line breaks, bullet and numbered lists, task lists
(`- [x]` with a disabled checkbox), block quotes, fenced code blocks (with a `language-…` class for highlighting),
horizontal rules, inline `code`, **bold**, *italic*, ~~strike~~, links, `<https://…>` autolinks, images and mentions
(`[@Name](mention:id)`). Lists nest (a list indented under an item belongs to that item). It does not understand tables, footnotes or raw HTML (shown as text).

Safety: links must pass `isSafeLink` (otherwise they become plain text), outside links get
`rel="noopener noreferrer nofollow"`, images load only from `https`.

## Props

- `source` — the Markdown text. `null` or missing shows nothing (or the child text).
- `children` — a string child, used when `source` is not given: `<Markdown>{text}</Markdown>`.
- `images` — `false` hides images (alt text is shown). Default true.
- `newTab` — open `http(s)` links in a new tab. Default true; `false` keeps them in the same tab.
- `headingOffset` — number added to each heading level (capped at `h6`). With `1`, `#` renders as `<h2>`: use it when
  your page already has an `<h1>`.
- `class` — extra classes on the wrapper (string, array or object).

## Example

```tsx
import { Markdown, Button } from "march/ui";

function Comment(props: { body: string }) {
  let $raw = false;
  return <section class="comment">
    {/* the body was typed by a user: scripts and raw HTML stay inert */}
    <Markdown source={props.body} headingOffset={2} images={false} />
    <Button variant="link" on:click={() => { $raw = !$raw; }}>View source</Button>
    <If when={$raw}><pre>{props.body}</pre></If>
  </section>;
}
```

## Accessibility and keyboard

Output is semantic HTML (real headings, lists, `<a>`, `<pre>`), so screen readers navigate it normally. Task list
checkboxes are disabled and wrapped in a label with their text. Heading levels follow the source: use `headingOffset` so
the page keeps one `<h1>` and a sensible outline.

## Common mistakes

- Putting HTML in the Markdown and expecting it to render: it is deliberately shown as text.
- Using `<Markdown source={$text.peek()} />`: the value is read once. Pass the signal (`source={$text}`) so it updates.
- Expecting a table: tables are not supported; show tabular data with `Table`.
