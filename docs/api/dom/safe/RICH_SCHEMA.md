`RICH_SCHEMA` is the allowlist that decides what rich text may contain: which HTML elements survive, which attributes each
may keep, and which tags are renamed to a canonical one. `parseHtml` and `sanitizeNode` read it to clean HTML pasted from
the clipboard or imported from outside; the Markdown renderer and rich text editors share it. Anything it does not list
is removed (its text stays).

## When to use

- Cleaning untrusted HTML to the rich text subset: call `parseHtml(html)` or `sanitizeNode(node)`; the schema is their
  default and you do not pass it.
- A different subset (comments that allow only bold and links): build your own `SafeSchema` with fewer tags and pass it as
  the second argument.
- Never to "escape" HTML for display: for plain text, set `textContent`.

## How it works

It is a `SafeSchema`: `tags` maps an element name to the attribute names allowed on it, and `rename` maps other names to
an allowed one.

- Allowed elements: `p`, `br`, `strong`, `em`, `u`, `s`, `code`, `a`, `h1`–`h4`, `blockquote`, `ul`, `ol`, `li`, `pre`,
  `hr`, `span`.
- Allowed attributes: `code` keeps `class` (only `language-…` values), `a` keeps `href` (only safe addresses: http(s),
  mailto, tel, relative), `ol` keeps `start`, `li` keeps `data-task` (`"x"` or `" "`, a task-list checkbox state), `span`
  keeps `data-mention` (a mention chip; a `span` without it is unwrapped). Every other attribute is dropped, including
  `style`, `class` on other elements and every event handler.
- Renames: `b` → `strong`, `i` → `em`, `strike` and `del` → `s`, `ins` → `u`, `h5` and `h6` → `h4`, and `tt`, `kbd`,
  `samp` → `code`.

The schema is an object you could modify, but treat it as a constant: copy it (`{ tags: { ...RICH_SCHEMA.tags, … } }`)
to extend it.

## Example

```ts
import { parseHtml, RICH_SCHEMA, type SafeSchema } from "march/dom/sanitize";

// A stricter schema: only bold, italic and links
const COMMENT: SafeSchema = {
  tags: { p: [], br: [], strong: [], em: [], a: ["href"] },
  rename: { b: "strong", i: "em" },
};
const clean = parseHtml('<p onclick="x()">Hi <b>there</b> <script>alert(1)</script></p>', COMMENT);
// <p>Hi <strong>there</strong> </p>: onclick and the script are gone
const rich = parseHtml("<h5>Title</h5>", RICH_SCHEMA); // <h4>Title</h4>
```

## Common mistakes

- Adding `style`, `class` or `on…` attributes to a copy of the schema: they are not URL-checked, so you reopen the holes
  the schema exists to close. Only add attributes whose values are harmless.
- Adding `img` or `iframe` without a source check: only `href` and `src` values go through the safe-URL test.
