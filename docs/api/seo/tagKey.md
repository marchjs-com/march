`tagKey()` computes the identity of a head tag: a short string such as `name:description`, `property:og:title` or
`link:canonical`. Two tags with the same key are "the same tag", so a later one replaces an earlier one and the DOM
writer can find the element it must update. It is an internal helper exported for tools that read or write heads.

## When to use

- Your own tool reads tags from existing HTML and must match them against `resolveHead` output.
- In app code you rarely need it: give a meta or link a `key` field to control matching, or use `useHead`.

## How it works

`tagKey(tag, attrs)` takes the element name and its attributes (a `null` or missing attribute means "absent") and
returns:

- `title` for `"title"`.
- For `meta`: `charset`, else `name:<name>`, else `property:<property>`, else `http-equiv:<lower-cased value>`; a meta
  with none of these has no key (`null`).
- For `link` with a `rel`: `link:canonical` for a canonical link; otherwise `link:<rel>:<hreflang>:<media>:<href>`,
  where the `href` is left out for `rel="alternate"` and for links with `hreflang`, so one alternate per language
  exists. Other tags (`script`…) give `null`.

The same rules are used for tags written by March and for tags found in the HTML, which is what makes in-place
updating of static tags possible.

## Parameters

- `tag` — the element name, lower case (`"meta"`, `"link"`, `"title"`).
- `attrs` — attribute map; `null` / `undefined` values count as missing.

## Returns

The key string, or `null` when the tag cannot be keyed.

## Example

```ts
import { tagKey } from "march/seo";

tagKey("meta", { name: "description" });                    // "name:description"
tagKey("meta", { property: "og:title" });                   // "property:og:title"
tagKey("link", { rel: "canonical", href: "https://a.dev" }); // "link:canonical"
tagKey("link", { rel: "alternate", hreflang: "tr", href: "/tr" }); // "link:alternate:tr::"
tagKey("script", {});                                       // null
```

## Common mistakes

- Expecting two `<link rel="preload">` for different files to collide: their `href` is part of the key, so they do not.
- Passing upper-case element names: compare against lower case (`"meta"`), or the key is `null`.
