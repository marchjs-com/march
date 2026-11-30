`SiteFooter` is the end of a website. It gathers what people look for at the bottom of a page: the brand with a short
line about the product, columns of links, social icons, an optional newsletter sign-up, and a bottom row with the
copyright, legal links (privacy, terms) and a "back to top" button. An optional very large wordmark can fill the last line
as a design touch. Link columns fold to two per row on tablets and stack on phones.

## When to use

- The last element of a marketing or product site: **SiteFooter**.
- The bar at the top with the same brand and links: **SiteNav**.
- A footer of an application screen or a table (not a site): build it from your own markup.
- Only a newsletter form: **Newsletter** (SiteFooter embeds it through `newsletter`).

## How it works

It renders a `<footer>` with a top area and a bottom row, all static markup built once; only text props given as
accessors stay live (`about`, `copyright`, the "back to top" label).

- **Brand.** `brand` is a `Brand` props object (`{ name, mark?, sub?, href?, size? }`), just a name string, or any node
  you built yourself.
- **Columns.** Each column is a `<nav>` named by its title (when the title is a string) with an `<h3>` and a list of links.
- **Social.** Each item is an icon-only IconButton round link; `label` is its accessible name (required) and the links
  open with `rel="noopener"`.
- **Newsletter.** `newsletter` takes `Newsletter` props (at least `onSubmit`) and renders the form in the top area, in the
  stacked layout unless you set `layout`.
- **Bottom row.** `copyright` defaults to "© <current year> <brand name>" (the name is empty when `brand` is a node);
  `false` removes the line. `legal` links follow. The back-to-top button scrolls smoothly (instantly with reduced motion).
- **Wordmark.** `wordmark` is drawn large across the bottom and hidden from screen readers (`aria-hidden`).

## Props

- `brand` — required: Brand props, a string or a node.
- `about` — short line under the brand (text or accessor).
- `columns` — `{ title, links: { label, href }[] }[]`.
- `social` — `{ label, href, icon }[]`.
- `newsletter` — Newsletter props.
- `copyright` — text / accessor, or `false`.
- `legal` — `{ label, href }[]`.
- `wordmark` — text or node.
- `toTop` — `false` removes the back-to-top button (default shown). `toTopIcon` — its icon; `toTopLabel` — its accessible
  name (default "Back to top", translated).
- `class` — extra class on the footer.

## Example

```tsx
import { SiteFooter } from "march/landing";
import { mail } from "march/icons";

function Footer() {
  return <SiteFooter
    brand={{ name: "HADİ", href: "/" }}
    about="Tools for people who build the web."
    columns={[
      { title: "Product", links: [{ label: "Pricing", href: "/pricing" }, { label: "Changelog", href: "/changelog" }] },
      { title: "Company", links: [{ label: "About", href: "/about" }, { label: "Contact", href: "/contact" }] },
    ]}
    social={[{ label: "Email us", href: "mailto:hello@example.com", icon: mail }]}
    newsletter={{ title: "Stay in the loop", onSubmit: async (email) => { await fetch("/api/subscribe", { method: "POST", body: email }); } }}
    legal={[{ label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" }]}
    wordmark="HADİ"
  />;
}
```

## Accessibility and keyboard

The footer is a `<footer>` landmark; each link column is a labelled `<nav>`. Social links are named by `label`. The
back-to-top control is a real button reachable with Tab, named by `toTopLabel`. The wordmark is decorative.

## Common mistakes

- Giving a social item no meaningful `label`: the icon alone has no name for screen readers.
- Passing a node as `brand` and expecting the default copyright to contain the name: set `copyright` yourself.
- Links in `columns` that use client routes with `href` only: they are plain `<a>` elements; use full paths and handle
  navigation through your router's link interception, or a full page load happens.
