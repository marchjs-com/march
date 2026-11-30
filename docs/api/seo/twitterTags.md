`twitterTags()` turns a Twitter / X card description into `<meta name="twitter:…">` tags. X reads these to draw the
preview card for a shared link; when they are missing it falls back to the Open Graph tags, which is why most pages
only need `og` and let March derive the rest.

## When to use

- In an app, give `twitter: { … }` in a head input only when the X card must differ from the Open Graph one (a
  `site` handle, a different image); `resolveHead` calls this and fills the gaps from the Open Graph values.
- Call `twitterTags` directly when you assemble tags yourself.

## How it works

It returns `MetaTag[]` objects `{ name, content }`; missing or empty fields are skipped.

- `twitter:card`: the `card` you give (`"summary"`, `"summary_large_image"`, `"app"`, `"player"`); if you give none,
  `"summary_large_image"` when an `image` is present, otherwise `"summary"`.
- `site` and `creator` (the `@handle`s), `title`, `description` and `image` map to `twitter:site`,
  `twitter:creator`, `twitter:title`, `twitter:description`, `twitter:image`; `imageAlt` becomes `twitter:image:alt`.

Inside `resolveHead` the title, description and image missing from `twitter` are taken from `og`, then from the head
itself. `twitterTags` alone does no such filling.

## Parameters

- `tw` — `TwitterInput`: `card`, `site`, `creator`, `title`, `description`, `image`, `imageAlt`.

## Returns

An array of `MetaTag`.

## Example

```ts
import { twitterTags } from "march/seo";

twitterTags({ site: "@shop", title: "Red running shoes", image: "https://shop.example/red.jpg", imageAlt: "A red shoe" });
// twitter:card=summary_large_image, twitter:site, twitter:title, twitter:image, twitter:image:alt
```

## Common mistakes

- Setting `card: "summary_large_image"` without an image: the card renders empty.
- Writing the handle without `@`: pass it as `"@shop"`.
