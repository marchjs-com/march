`ogTags()` turns an Open Graph description into the list of `<meta property="og:…">` tags. Open Graph is what Facebook,
LinkedIn, Slack, Discord, messengers and many others read to draw the preview card when a link is pasted: title,
description, picture, site name.

## When to use

- In an app, give `og: { … }` in a head input (`installSeo` defaults, a route's `head`, `useHead`); `resolveHead`
  calls this and fills missing title, description and URL from the page itself.
- Call `ogTags` directly when you build tags on your own and want the same output rules.

## How it works

It returns `MetaTag[]` objects `{ property, content }`. A field that is missing or an empty string is skipped; numbers
are turned into strings.

- `og:type` is always present, `"website"` by default.
- `title`, `description`, `url`, `siteName`, `locale` become `og:title`, `og:description`, `og:url`, `og:site_name`,
  `og:locale`.
- `image` is a string (the picture address) or an `OgImage` `{ url, alt, width, height, type }`, which also produces
  `og:image:alt`, `og:image:width`, `og:image:height` and `og:image:type`.

Unlike `resolveHead`, `ogTags` fills nothing in from the page and makes no address absolute: pass final values.

## Parameters

- `og` — `OgInput`: `title`, `description`, `image`, `url`, `type`, `siteName`, `locale`.

## Returns

An array of `MetaTag`, in the order type, title, description, url, site name, locale, image fields.

## Example

```ts
import { ogTags } from "march/seo";

ogTags({
  title: "Red running shoes",
  image: { url: "https://shop.example/red.jpg", alt: "A red shoe", width: 1200, height: 630 },
  siteName: "Shop",
});
// og:type=website, og:title, og:site_name, og:image, og:image:alt, og:image:width, og:image:height
```

## Common mistakes

- A relative image address: crawlers need an absolute URL; the `/path` shortcut works only through `resolveHead` with
  `site`.
- Sizes missing: without `width` / `height` some platforms download the image before they can lay the card out.
