`htmlToMarkdown(html)` converts a piece of HTML (a copied web page, text from a word processor, an HTML email) into
clean Markdown. RichTextEditor uses it when you paste formatted content; call it yourself when you need the same
conversion without an editor, for example to import HTML into a field whose value is Markdown.

## When to use

- You receive HTML from outside (clipboard, an import, an API) and want to store or edit it as Markdown.
- You build an editor next to RichTextEditor and want the same paste behaviour.
- The opposite direction (Markdown to HTML): render with `Markdown` or `markdownNodes()`; this function does not do that.
- You must keep every piece of the source HTML (tables, images, colours, scripts): it will not; it keeps a small,
  safe subset.

## How it works

The function does not hand the string to the browser's HTML parser to run. `parseHtml()` builds the nodes through March's
safe content core, an allowlist: only the elements and attributes of the rich text subset survive (paragraphs, headings,
blockquote, lists, code blocks, line breaks, bold, italic, strikethrough, inline code, links with safe addresses and
mention chips). Scripts, event attributes, styles, `javascript:` links and unknown elements are dropped before anything
can run. The result is then normalized into plain blocks: loose text becomes paragraphs, `<div>` and `<section>` wrappers
are flattened, and an `<h1>` becomes `<h2>` so a pasted page title does not outrank the title of your own document. Finally
the nodes are written as Markdown (`**bold**`, `[text](address)`, `## heading`, `- item`, fenced code), with Markdown
characters in ordinary text escaped so they stay literal.

It needs a DOM (it creates a `div` through `document`), so call it in the browser or in a test environment that has a
document; on a server without one it throws.

## Parameters

- `html` - the HTML text. A fragment is fine (no `<html>` or `<body>` needed).

## Returns

A Markdown string. Empty or contentless HTML gives an empty string.

## Example

```tsx
import { htmlToMarkdown, RichTextEditor } from "march/ui";

export function Importer() {
  let $md = "";

  const importHtml = async () => {
    // Copy rich content from anywhere, then read it as HTML and keep it as Markdown.
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (item.types.includes("text/html")) $md = htmlToMarkdown(await (await item.getType("text/html")).text());
    }
  };

  return (
    <div>
      <button on:click={importHtml}>Import from clipboard</button>
      <RichTextEditor bind:value={$md} />
    </div>
  );
}
```

## Common mistakes

- Treating the output as a faithful copy: tables, images, colours and fonts are removed on purpose.
- Passing untrusted HTML to something else after checking it with this function: use the Markdown result, not the
  original string.
- Calling it on the server: it needs `document`.
