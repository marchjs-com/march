`scanTags()` is the small HTML tag scanner behind `checkHtml`. It reads an HTML string and returns every start tag with
its attributes, plus the text of the raw-text elements (`script`, `style`, `title`, `textarea`), in document order. It
needs no DOM, so it runs in Node, a worker or a build script. It is exported for tools that make their own SEO rules.

## When to use

- You write a custom check on top of the same scanner (for example "every page has a `hreflang` alternate").
- For parsing real HTML in general, use a real parser (`parseHtml` in `march/dom/sanitize`, or the browser's
  `DOMParser`): this scanner is deliberately limited.

## How it works

A regular expression walks the string, skipping comments, and for each start tag builds
`{ name, attrs, text? }`. Names and attribute names are lower-cased; attribute values (double-quoted, single-quoted or
bare) have HTML entities decoded (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;`, numeric `&#…;` / `&#x…;`). An
attribute with no value gets the empty string, so `"alt" in attrs` tells whether it was present.

For `script`, `style`, `title` and `textarea` the `text` is everything up to the closing tag, undecoded. End tags are
not returned, nested structure is not built, and text outside raw-text elements is ignored.

## Parameters

- `html` — the page or fragment as text.

## Returns

An array of `{ name: string; attrs: Record<string, string>; text?: string }`.

## Example

```ts
import { scanTags } from "march/seo";

const tags = scanTags(`<title>Hi &amp; bye</title><img src="/a.png" alt><meta name="robots" content="noindex">`);
tags.find((t) => t.name === "title")?.text;              // "Hi &amp; bye" (raw text, not decoded)
tags.find((t) => t.name === "img")?.attrs;               // { src: "/a.png", alt: "" }
tags.filter((t) => t.name === "meta").map((t) => t.attrs.name); // ["robots"]
```

## Common mistakes

- Expecting decoded title text: `text` of raw-text elements is exactly what is in the source; `checkHtml` decodes it.
- Using it to find elements inside text-like content or inside `<template>` structure: it only knows tags, not nesting.
