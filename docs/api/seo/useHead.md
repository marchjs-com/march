`useHead()` lets a component add tags to the page's `<head>` for as long as the component is on screen: a title, a
description, Open Graph and Twitter cards, a canonical link, JSON-LD. When the component goes away, its tags go with
it and the previous values come back.

## When to use

- A page-level component whose head depends on data loaded at run time (a product, an article): **`useHead`**.
- A head that depends only on the route and its parameters: put `head` on the route (see `installSeo`) instead.
- App-wide values (site name, default image): `defaults` in `installSeo`.

## How it works

`useHead(input)` registers one entry in the shared head list and returns a function that removes it. Entries merge in
the order they were added, after the app defaults and the route's head, so a component's `title` beats the route's.
If you call it inside a component (an owner exists) it removes itself on cleanup; outside one you must call the
returned function yourself.

`input` is a `HeadInput` object or a function returning one (or `null` to add nothing). A function is **tracked**: every
signal read inside it re-runs the merge when it changes and only the affected tags are rewritten, so you do not need
an effect of your own. Without `installSeo` it still works with built-in merging of the entries.

## Parameters

- `input` — `HeadInput` or `() => HeadInput | null | undefined`. Fields: `title`, `titleTemplate`, `description`,
  `canonical` (an address, or `true` to build it from the site and path), `robots`, `lang`, `meta[]`, `link[]`,
  `og` / `twitter` (an object, or `false` to switch the card off), `jsonLd`.

## Returns

A function that removes this entry's tags. Calling it twice is harmless.

## Example

```tsx
import { useHead, ld } from "march/seo";

function ProductPage(props: { product: () => { name: string; blurb: string; photo: string; price: number } }) {
  // A function: the head follows the product signal
  useHead(() => ({
    title: props.product().name,
    description: props.product().blurb,
    og: { image: props.product().photo },
    jsonLd: ld.product({ name: props.product().name, price: props.product().price, currency: "EUR" }),
  }));
  return <h1>{props.product().name}</h1>;
}
```

## Common mistakes

- Passing an object built from signals once (`useHead({ title: $name })` reads `$name` a single time): pass a function.
- Calling it outside a component and never calling the returned function: the tags stay after navigation.
- Setting `title` and expecting no template: the `titleTemplate` is applied to `title`.
