`headToHtml()` turns a list of head tags into HTML text. It is for places with no live document: the build step that
writes each page's HTML, a server, a preview pane, a snapshot test.

## When to use

- Writing the `<head>` of a prerendered page: `headToHtml(resolveHead(inputs, opts), { mark: true })`.
- Showing "what the head will look like" in a tool.
- In the browser, tags are written with `applyHead` (DOM calls); you do not need HTML text there.

## How it works

Each `Tag` becomes one line: `<title>…</title>`, `<meta …>`, `<link …>` or `<script …>…</script>`, joined by newlines.
Attribute values and the title text are escaped (`& < > "`). A JSON-LD body is inserted as is, because
`resolveHead` already made it safe with `jsonLdText` (no `</script`, no `<!--` inside).

With `mark: true` every tag except the title gets a `data-m-head` attribute. That is how the browser later recognises
them as March's: `applyHead` updates a marked tag in place instead of adding a duplicate, and removes it when the route
no longer wants it.

## Parameters

- `tags` — `Tag[]` from `resolveHead`.
- `options.mark` — default `false`. Add `data-m-head` so the client adopts the tags (use it for prerendered pages).

## Returns

A string, one tag per line, no wrapping `<head>`.

## Example

```ts
import { resolveHead, headToHtml } from "march/seo";

const tags = resolveHead([{ title: "About", description: "Who we are.", robots: "index,follow" }]);
const html = headToHtml(tags, { mark: true });
// <title>About</title>
// <meta name="description" content="Who we are." data-m-head>
// <meta name="robots" content="index,follow" data-m-head>
```

## Common mistakes

- Forgetting `mark: true` on prerendered pages: the client then adds a second set of tags instead of adopting these.
- Putting the output inside an HTML attribute or script: it is meant for the document head only.
