`ld` is a set of builders for JSON-LD, the structured data (schema.org vocabulary) that search engines read to show
rich results: star ratings and prices under a product, breadcrumbs under a link, an FAQ that expands in the results.
Each builder takes a small typed object and returns a plain JSON object with `@context` and `@type` filled in, ready to
pass as `jsonLd` in a head input. Empty values (`undefined`, `null`, `""`) are left out.

## When to use

- Describing the page's content to search engines: a product, an article, the organization behind the site, the
  breadcrumb trail, a list of questions and answers.
- For a schema.org type that has no builder, write the object yourself (`{ "@context": "https://schema.org", "@type": … }`);
  `jsonLd` accepts any object.

## How it works

`ld` is an object of functions; none of them touches the page. You pass the result to `jsonLd` in `installSeo`
defaults, a route's `head` or `useHead`; March then writes it as a `<script type="application/ld+json">` with
`jsonLdText` (so values cannot break out of the script). On prerendered pages the block is written at build time.

- `ld.website({ name, url, search? })`: a WebSite; `search` is a URL template with `{q}`, which gives the site a search
  box action in results.
- `ld.organization({ name, url?, logo?, sameAs? })`: the company; `sameAs` lists its social profile URLs.
- `ld.breadcrumbs([[name, path], …], site?)`: a breadcrumb list; relative paths are made absolute with `site`.
- `ld.article({ headline, description?, image?, datePublished?, dateModified?, author?, url? })`: `author` is a name or
  `{ name, url }`; dates are ISO strings.
- `ld.product({ name, description?, image?, sku?, brand?, price?, currency?, availability?, rating? })`: when `price` is
  given it adds an Offer (`availability`: `"InStock"`, `"OutOfStock"` or `"PreOrder"`); `rating` is `{ value, count }`.
- `ld.faq([[question, answer], …])`: a FAQPage.

## Parameters

See each builder above. The input types are `OrgInput`, `ArticleInput` and `ProductInput`.

## Returns

A `JsonLd` object (or, for a list of blocks, give an array to `jsonLd`).

## Example

```tsx
import { useHead, ld } from "march/seo";

function ShoePage(props: { shoe: () => { name: string; price: number } }) {
  useHead(() => ({
    title: props.shoe().name,
    jsonLd: [
      ld.breadcrumbs([["Home", "/"], ["Shoes", "/shoes"], [props.shoe().name, "/shoes/1"]], "https://shop.example"),
      ld.product({ name: props.shoe().name, price: props.shoe().price, currency: "EUR", availability: "InStock" }),
    ],
  }));
  return <h1>{props.shoe().name}</h1>;
}
```

## Common mistakes

- Describing things the page does not show (a rating nobody gave): search engines may penalise it.
- Forgetting `currency` with `price`: the Offer is then incomplete.
- Relative image or `url` values: use absolute addresses; only `breadcrumbs` converts paths, and only with `site`.
