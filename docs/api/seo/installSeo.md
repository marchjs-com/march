`installSeo()` switches on route-based head management. A page needs a `<title>`, a description, a canonical link and
social cards that match the page the person is on; in a single-page app those change on every navigation, and search
engines and link previews read them. After `installSeo`, every route can declare its own `head`, and March writes the
merged result into `document.head` each time the route changes.

## When to use

- Once, at start-up, in an app that has routes and should be found by search engines or shared as link previews:
  **`installSeo({ site, titleTemplate, defaults })`**.
- A component that must add or change tags while it is on screen (a product page with its own image and JSON-LD):
  **`useHead()`**.
- Writing HTML for a build step or a preview without the browser: use `resolveHead()` and `headToHtml()` directly.

## How it works

Head inputs are merged in order, later ones winning: the `titleTemplate` and `defaults` from the options, an automatic
canonical link, the current route's `head`, then every `useHead()` entry. The merge runs in an effect, so signals read
inside a head function re-write only the tags that changed. The result goes through `applyHead` (tags already in the
static HTML are updated in place, and put back when no longer wanted).

A route's `head` can be an object or a function of the route target (`to.params`, `to.query`, `to.meta`). If the route
has a title of its own and its head sets none, that title is used as is, without the template. A not-found route gets
`robots: "noindex"` unless you turn that off. Calling `installSeo` again replaces the options.

## Parameters

`installSeo(opts?)` with `SeoOptions`:

- `site` — absolute origin (and base path) of the published site, e.g. `"https://shop.example"`. Needed for the
  canonical link, `og:url` and for turning `/image.png` into an absolute address.
- `titleTemplate` — `"%s · Shop"` or `(title) => string`, applied to titles set through `title`.
- `defaults` — a `HeadInput` applied to every page (site name, default image, `lang`…).
- `canonical` — automatic canonical link from `site` plus the path. On by default when `site` is given; never added in
  hash routing, where every route is one document. `false` turns it off.
- `noindexNotFound` — default `true`: not-found pages get `robots: noindex`.
- `jsonLd` — default `true`. Set `false` under a Trusted Types policy (`require-trusted-types-for 'script'`), because
  script text written at run time is blocked there. Prerendered pages keep the JSON-LD from the build.

## Returns

Nothing (`void`).

## Example

```tsx
import { installSeo } from "march/seo";
import { createRouter } from "march/router";

installSeo({
  site: "https://shop.example",
  titleTemplate: "%s · Shop",
  defaults: { lang: "en", og: { siteName: "Shop" } },
});

const router = createRouter({
  routes: {
    "/": { load: () => import("./Home.tsx"), head: { title: "Home", description: "Shoes, bags and more." } },
    // A head can be a function of the route target
    "/shoes/:id": { load: () => import("./Shoe.tsx"), head: (to) => ({ title: `Shoe ${to.params.id}` }) },
  },
});
```

## Common mistakes

- Leaving out `site`: relative image addresses and the canonical link cannot be made absolute.
- Expecting a canonical link in hash routing: it is skipped on purpose; set `canonical` per page if you need one.
- Calling `installSeo` after the first navigation: install it before the router starts so the first route is covered.
