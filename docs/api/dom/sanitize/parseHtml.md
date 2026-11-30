`parseHtml()` turns an untrusted HTML string into a `DocumentFragment` that contains only what an allowlist permits. Use
it for HTML you did not write: text pasted from the clipboard, a Word or Google Docs fragment, an imported note, an
email body. The result is safe to append to the page; scripts, event handlers, styles and unknown elements are gone.

## When to use

- Pasting rich text into an editor, importing HTML, showing user-supplied formatting: **`parseHtml(html)`**.
- Cleaning DOM nodes that already exist (a `contenteditable` tree): **`sanitizeNode(node)`**.
- Plain text from users: do not parse; set `textContent`.
- Markdown from users: the Markdown renderer has its own safe path.

## How it works

It never calls `innerHTML` or `DOMParser`. A small tokenizer walks the string and builds elements with `createElement` /
`setAttribute`, so it also works where Trusted Types forbid HTML strings (`require-trusted-types-for 'script'`).

- **Dropped with their content**: `script`, `style`, `iframe`, `object`, `embed`, `svg`, `math`, `template`, `form`,
  `input`, `button`, `select`, `textarea`, `audio`, `video`, `canvas`, `head`, `meta`, `link` and friends. Comments,
  doctype and processing instructions are skipped.
- **Unwrapped**: any other element not in the schema (`div`, `font`, `table`…) disappears but its text and allowed
  children stay.
- **Attributes**: only those the schema lists for that tag, and `href` / `src` must pass `isSafeLink` (no `javascript:`,
  `data:`, `vbscript:`). A link with no safe address becomes its plain text. Event handlers and `style` are never copied.
- **Renames**: `b` → `strong`, `i` → `em` and so on (see `RICH_SCHEMA`).
- **Office styles**: inline `font-weight: bold`, `font-style: italic` and underline / line-through on `span` or `font`
  are read to recreate `strong`, `em`, `u`, `s` elements (the style itself is not kept). A Google Docs wrapper
  `<b style="font-weight:normal">` is not treated as bold.
- **Whitespace**: runs collapse to one space, except inside `pre`. Text is entity-decoded with `decodeEntities`.

It does not repair structure: pass the fragment through `normalizeBlocks` to get clean paragraphs.

## Parameters

- `html` — the markup string.
- `schema` — a `SafeSchema`; default `RICH_SCHEMA`.
- `d` — the `Document` that creates the nodes; default `document`.

## Returns

A `DocumentFragment` of allowed nodes.

## Example

```ts
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

editor.addEventListener("paste", (e) => {
  const html = e.clipboardData?.getData("text/html");
  if (!html) return;
  e.preventDefault();
  // Untrusted clipboard HTML -> clean nodes -> tidy blocks
  const frag = normalizeBlocks(parseHtml(html));
  editor.appendChild(frag);
});
```

## Common mistakes

- Setting `innerHTML` with the result of `fragment.textContent` or a serialised copy: re-parsing by the browser throws
  away the safety you just got. Append the fragment itself.
- Expecting tables, images or colours: the rich text schema does not allow them; pass a wider schema deliberately.
- Treating it as a full HTML5 parser: tokens it cannot read (a stray `<`) become text.
