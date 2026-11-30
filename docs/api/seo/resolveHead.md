`resolveHead()` is the pure part of March's head management: it takes several head descriptions (app defaults, a
route's head, a component's head) and merges them into one flat list of tags to write. It touches no DOM and no global
state, so it also runs at build time, in a server, in a preview or in a test.

## When to use

- Generating the `<head>` of a static page or a preview: `resolveHead(...)`, then `headToHtml(tags)`.
- Testing what a given set of inputs would produce.
- In an app, you normally use `installSeo` and `useHead`, which call it for you.

## How it works

Inputs are walked in order; falsy ones (`null`, `undefined`, `false`) are skipped. For each field, the later input
wins: `title`, `description`, `canonical`, `robots`. `og` and `twitter` objects are merged key by key (`false` switches
the card off). `meta` and `link` entries are keyed (`name:description`, `property:og:title`, `link:canonical`…), so a
later entry with the same key replaces the earlier one; `jsonLd` blocks accumulate.

- The title is `title` run through `titleTemplate` (a `%s` string or a function); `titleRaw` is used as is, when no
  `title` is set.
- `canonical: true` becomes `site` + `path`, and only when both are given in the options.
- `og` is filled from the head itself (title, description, canonical as `og:url`); a `/relative` image becomes absolute
  with `site`. `twitter` falls back to the Open Graph values. Explicit `meta` entries are never overwritten by these
  generated tags.

## Parameters

- `inputs` — an array of `HeadInput | null | undefined | false`, lowest priority first.
- `opts` — `{ site?, path? }`: the site origin and the current route path, used for `canonical: true` and for absolute
  image addresses.

## Returns

A `Tag[]`: `{ tag: "title", key, text }`, `{ tag: "meta" | "link", key, attrs }` and
`{ tag: "script", key, attrs, text }` (JSON-LD). The `key` is what `applyHead` matches against existing tags.

## Example

```ts
import { resolveHead, headToHtml } from "march/seo";

const tags = resolveHead(
  [
    { titleTemplate: "%s · Shop", og: { siteName: "Shop" } },
    { title: "Shoes", description: "All our shoes.", canonical: true },
  ],
  { site: "https://shop.example", path: "/shoes" },
);
console.log(headToHtml(tags));
// <title>Shoes · Shop</title> + description, og:*, twitter:*, canonical https://shop.example/shoes
```

## Common mistakes

- Putting inputs in the wrong order: the last one wins, so defaults go first.
- Expecting `canonical: true` to work without `site` and `path`: no link is produced.
