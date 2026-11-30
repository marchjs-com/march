`jsonLdText()` serialises a JSON-LD object into the text that goes inside `<script type="application/ld+json">`, in a
form that cannot break out of the script element. JSON-LD is the structured data (products, articles, breadcrumbs) that
search engines read; you build the object, March writes it with this function.

## When to use

- In an app you pass objects (`jsonLd: ld.product({ … })`) and March calls this for you in `resolveHead`.
- Call it yourself only when you write a JSON-LD `<script>` by hand (a server template, a custom head writer).

## How it works

It is `JSON.stringify` followed by escaping of the characters that are dangerous inside an HTML script: `<` becomes
`<`, `>` becomes `>`, `&` becomes `&`, and the line separators U+2028 / U+2029 become ` ` /
` `. In JSON these escapes mean exactly the same characters, so parsers read the same data, but the HTML parser
never sees `</script>` or `<!--` inside a string value. This matters when a value comes from users (a product name
containing `</script><script>alert(1)`).

## Parameters

- `data` — a `JsonLd` object (a record), or an array of them.

## Returns

A string of JSON.

## Example

```ts
import { jsonLdText, ld } from "march/seo";

const data = ld.article({ headline: "Why </script> breaks pages", author: "Ada" });
const body = jsonLdText(data);
const html = `<script type="application/ld+json">${body}</script>`;
// body contains </script>, so the element cannot be closed early
```

## Common mistakes

- Using plain `JSON.stringify` for the script body: a `</script>` inside a value ends the element and injects markup.
- Escaping the result again with an HTML escaper: the script body is raw text, not an attribute; the `\u` escapes are
  already enough.
