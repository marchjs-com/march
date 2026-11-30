`Layout` is the frame that every screen of an app shares. You write the parts that stay the same from page to page
once (the top bar, the side navigation, a table of contents, the footer, a back-to-top button) and put the changing
page inside it, usually the router's `<Outlet/>`. Besides the visible regions it runs **features**: small page-wide
behaviours such as "show a back-to-top button after scrolling" or "move focus to the new page after navigation", each
switched on or off by name. Pages inside the layout can add to it or swap a region while they are shown.

## When to use

- The root of an app with routes: **Layout** around `<Outlet/>`, with `header`, `nav`, `aside` and `footer` as needed.
- An app frame that must always draw the skip link and `<main>`, even with no regions: **AppShell** (it is
  `Layout.extend({ framed: true })`).
- Several kinds of frames (a docs layout with a table of contents, a bare checkout layout): make each with
  **defineLayout** or `Layout.extend({ … })` instead of copying markup.
- A single screen's heading, actions, breadcrumbs and tabs: **Page**. It goes inside a Layout (and brings the default
  one itself if there is none).
- A behaviour of your own that every page should get (a help button, analytics on route change): write it with
  **defineLayoutFeature** and turn it on in `features`.

## How it works

`Layout` runs once. It reads each prop, falling back to the defaults of its variant (`defineLayout(defaults)`), and
draws one of two things:

- **No region given** (and `framed` not set): a `<div class="m-layout">` with `display: contents`, so it adds no box;
  only its features and corners do anything. There is no `<main>` then, so `region("main")` is `null`.
- **Any region given**: the frame. A skip link (`a.m-skip` → `#main`), the nav as `<aside class="m-shell-nav">`, then a
  body column with `top`, a sticky `<header>`, a row of `<main id="main" tabindex="-1">` and the `aside`, and the
  `<footer>`. Below 1100 px the aside turns into a bottom sheet; a "Panel" button appears in the bottom-start corner to
  open it (Escape or the button closes it). Below 900 px the nav becomes a drawer bar (AppShell CSS).

Region content is held in a signal per region, so a page can replace it for as long as it is shown
(`useLayout().set("aside", <Filters/>)` or Page's `layout` prop) and the layout's own content comes back when the page
goes. `corners` content goes into the four fixed page corners (`top-start`, `top-end`, `bottom-start`, `bottom-end`;
start and end follow the writing direction), where controls stack in order instead of overlapping.

Features start after the frame is built. The built-in ones are tiny; what they draw (a Button, a Progress bar, the
ScrollToTop button) is loaded in its own chunk after the first paint, so they do not slow the start. Everything a
layout adds (corner nodes, listeners, features) is removed when the Layout is disposed. A Layout inside another one
does not start a named feature the outer one already runs, so an embedded demo does not get a second back-to-top
button.

The component provides its API through `LayoutContext`; components inside read it with `useLayout()`.

## Props

- `top`, `header`, `nav`, `aside`, `footer` — region content (a node, text, or an accessor). `null`, `undefined` or
  `false` means no region, so `header={$signedIn && <TopBar/>}` works. Any region turns the frame on.
- `children` — the page content, rendered inside `<main>`.
- `corners` — content for the page corners: `{ "top-end": <Status/>, "bottom-start": [a, b] }`, a node or a list each.
- `features` — the page-wide behaviours. An object by name: `true` on, `false` off, an object = on with those options,
  a function = your own feature under that name (the function is wrapped, never changed; features without a name
  get unique names, so one no longer stops another). A list (`[scrollToTopFeature({ threshold: 600 })]`) replaces the
  defaults; a function `(defaults) => list` edits them. `Layout`'s defaults are `scrollToTop` and `routeFocus`.
- `titleTemplate` — the document title pattern Page writes through: `"%s · Acme"`. Default `"%s"`.
- `framed` — `true` draws the frame even with no regions. Default: on when any region is given.
- `mainId` — the id of `<main>` and target of the skip link. Default `"main"`.
- `labels` — `{ skip, panel }`: the skip link text (default "Skip to content") and the aside button text (default
  "Panel"); a string or accessor each. The defaults are translated.
- `skipLink` — `false` removes the skip link. Default `true`.
- `asideToggle` — `false` removes the narrow-screen aside button; open the sheet yourself by setting `data-open` on
  `.m-layout-aside`. Default `true`.
- `class` — extra classes on `.m-layout`.

Built-in features, by name: `scrollToTop`, `readingProgress`, `routeFocus`, `autoHideHeader`, `shortcuts`, `consent`,
`toasts`, `credit`, `connection`, `feedback`, `devOverlay`. Each has its own page (`scrollToTopFeature`, …).

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet, Link } from "march/router";

function App() {
  let $signedIn = true;
  // footer: `false` (signed out) means "no footer".
  // features: the defaults stay on (scrollToTop, routeFocus); this adds the reading bar and tunes back-to-top.
  return <Layout
    titleTemplate="%s · Acme"
    header={<div class="topbar"><Link href="/">Acme</Link></div>}
    nav={<nav><Link href="/orders">Orders</Link><Link href="/customers">Customers</Link></nav>}
    footer={$signedIn && <small>Signed in</small>}
    corners={{ "top-end": <span class="env">staging</span> }}
    features={{ readingProgress: true, scrollToTop: { threshold: 600 } }}
    labels={{ skip: "Skip to the page" }}
  >
    <Outlet />
  </Layout>;
}
```

## Accessibility and keyboard

The frame gives screen readers landmarks: `header`, the nav `aside`, `main`, the side `aside` and `footer`. The skip
link is the first focusable element; it jumps to `<main>`, which takes focus from code (`tabindex="-1"`) without
drawing a focus ring. Corners are `role="group"` with a translated name. The aside button carries `aria-controls` and
`aria-expanded`; Escape closes the sheet and returns focus to the button. With `routeFocus` (on by default) focus moves
to `<main>` after each route change and the new document title is announced.

## Common mistakes

- Expecting a region to stay hidden when the Layout was not given it: `useLayout().set("aside", …)` or Page's
  `layout={{ aside }}` fills that slot for as long as the caller lives, and the frame classes follow. Give the layout
  the region itself when it should always be there.
- Passing a list to `features` to add one feature: a list replaces the defaults, so back-to-top and route focus are
  gone. Use the object form (`{ readingProgress: true }`) to add.
- Wrapping each page in its own `<Layout>`: put one Layout at the root and use **Page** (with `layout`, `corners`,
  `features`) for per-page changes.
- Giving two features the same corner and expecting a fixed position: corner controls stack by their `order`
  (lower = nearer the edge). Move one with its `corner` option (`scrollToTop` also takes `order`).
- Restyling the frame with wrappers of your own: target its parts instead (`.m-shell-header`, `.m-layout-aside`,
  `.m-layout-footer`, `.m-layout-main`, `.m-layout-aside-btn`).
