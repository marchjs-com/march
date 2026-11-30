`defineLayout(defaults)` makes a Layout component of your own: a frame with its regions, corners, features, title
pattern and labels already filled in. You use the result exactly like `Layout` (`<DocsLayout><Outlet/></DocsLayout>`),
and every prop given at the use site still overrides a default. It is how an app gets several kinds of frame (a docs
frame with a table of contents, a bare frame for sign-in) without repeating the same props in each place.

## When to use

- An app with more than one frame: one `defineLayout` (or `Layout.extend`) per kind.
- A frame that must start **without** the default features (`scrollToTop`, `routeFocus`): `defineLayout({ … })` starts
  from nothing, while `Layout.extend({ … })` keeps Layout's defaults and adds to them.
- A one-off change at one place: just pass props to `<Layout>`; no new component is needed.

## How it works

`defineLayout` returns a function component plus two members:

- `defaults` — the object you passed (read-only), useful in tests or to inspect a variant.
- `extend(more)` — a new layout on top of this one. Regions and settings in `more` replace the parent's; `corners` are
  merged corner by corner; `features` are combined: two config objects merge by name (the child wins, `false` turns a
  parent feature off), otherwise the child's list or function is applied to the parent's resolved list.

At render, each prop is taken from the props when it is not `undefined`, else from `defaults`. `corners` from the
defaults and the props are both shown (props win per corner). `features` go through `resolveFeatures(defaults.features,
props.features)`, so `features={{ readingProgress: true }}` adds to the variant's features and a list replaces them.

The built-in `Layout` is itself `defineLayout({ features: { scrollToTop: true, routeFocus: true } })`, and `AppShell`
is `Layout.extend({ framed: true })`.

## Parameters

- `defaults` — any `LayoutProps`: `top`, `header`, `nav`, `aside`, `footer`, `corners`, `features`, `titleTemplate`,
  `framed`, `mainId`, `labels`, `skipLink`, `asideToggle`, `class`. Default `{}`.

## Returns

A `LayoutComponent`: `(props: LayoutProps) => Element`, with `extend(more)` and `defaults`.

## Example

```tsx
import { defineLayout, Layout } from "march/ui";
import { Outlet } from "march/router";
import { TopBar, DocsNav, Toc } from "./chrome";

// A bare frame: no default features, just a header and a title pattern.
export const AuthLayout = defineLayout({ header: <TopBar minimal />, titleTemplate: "%s · Acme" });

// Builds on Layout: keeps back-to-top and route focus, adds a reading bar and a table of contents.
export const DocsLayout = Layout.extend({
  nav: <DocsNav />,
  aside: <Toc />,
  titleTemplate: "%s · Acme Docs",
  features: { readingProgress: true },
});

// A variant of the variant: same frame, but the header hides while scrolling down.
export const ArticleLayout = DocsLayout.extend({ features: { autoHideHeader: { after: 200 } } });

export const DocsRoot = () => <DocsLayout><Outlet /></DocsLayout>;
```

## Common mistakes

- Expecting `defineLayout({ … })` to keep back-to-top and route focus: it starts empty. Use `Layout.extend` to build
  on the default Layout.
- Putting JSX that must be fresh per mount into the defaults: a node created once (`header: <TopBar/>`) is a single
  DOM node, so two layouts of the same variant on screen at once would share and move it. For that case pass a
  function (`header: () => <TopBar/>`), which is called when the region renders.
- Passing `labels` to `extend` to change only one text: `labels` is replaced as a whole, not merged. Give both `skip`
  and `panel` if you need both.
