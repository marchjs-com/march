`AppShell` is the frame most applications sit in: a sidebar for navigation on the left (on the right in right-to-left
pages), a sticky header above the page, the scrolling page itself, and a "Skip to content" link before everything. On
narrow screens it turns into a single column: the sidebar collapses to a slim bar (a NavMenu inside shows its menu
button and becomes a drawer), and an `aside` panel becomes a bottom sheet opened from a corner button. You put your
navigation, header and routes into its slots; the frame handles the layout, the landmarks and the focus.

## When to use

- The outer frame of an app with a sidebar menu: dashboards, admin panels, tools. Put the router's `<Outlet />` as its
  children.
- A page frame without the always-on sidebar look (a website, a layout that only sometimes has regions): use
  **Layout**, which draws the frame only when a region is given. AppShell is exactly `Layout.extend({ framed: true })`.
- One page that adds to the frame (its own corner buttons, a header while it is shown): **Page** inside the shell, or
  `useLayout().set(…)`.
- A marketing site with a top navigation bar: **SiteNav** and site sections instead of a sidebar.

## How it works

AppShell runs once and draws its regions. Each region's content sits in a signal, so a page can swap it while it is
shown (`useLayout().set("header", …)` returns a restore and restores itself when the page goes away). The structure is:

- `<a class="m-skip">` (the skip link, visible on focus), then `<aside class="m-shell-nav">` for `nav`;
- a body column with `top` (a banner slot that collapses when empty), the sticky `<header>`, a row with `<main>`
  (`id="main"`, `tabindex="-1"`) and the `aside`, and the `<footer>`.

Desktop: the sidebar is sticky and as tall as the viewport, the header sticks to the top with a blurred background, and
only the page scrolls with the window. At 900 px and below the grid becomes one column; with a header, the sidebar's
menu button floats into the header's start. At 640 px and below a header shows only the last breadcrumb and a compact
search trigger.

**Features** are page-wide behaviours loaded in their own chunks after the first paint. The defaults are
`scrollToTop` (a back-to-top button in the bottom-end corner) and `routeFocus` (after a route change, focus moves to
`<main>` and the new document title is announced). Others by name: `readingProgress`, `autoHideHeader`, `shortcuts`,
`consent`, `toasts`, `credit`, `connection`, `feedback`, `devOverlay`. A layout inside another does not start the
features the outer one already runs. Everything a region, feature or corner adds is removed when the shell goes away.

## Props

- `nav` — the sidebar, usually a `NavMenu` or `NavSidebar`.
- `header` — the sticky header of the main column: title or breadcrumbs, search, user menu.
- `top` — a banner above the header (update available, offline notice).
- `aside` — a side panel next to the page; a bottom sheet with a "Panel" corner button on narrow screens.
- `footer` — a footer under the page.
- `children` — the page, usually the router's `<Outlet />`.
- `corners` — content for the four page corners: `{ "top-end": <Status /> }`; keys `top-start`, `top-end`,
  `bottom-start`, `bottom-end` (mirrored in right-to-left pages).
- `features` — `{ name: true | false | options }` to turn features on or off (merged with the defaults by name), a list
  to replace them, or a function over the default list.
- `titleTemplate` — the document title pattern pages write through, e.g. `"%s · Acme"`. Default `"%s"`.
- `mainId` — id of `<main>`, the skip link's target. Default `"main"`.
- `labels` — `{ skip, panel }`: the skip link text (default "Skip to content") and the aside button text (default
  "Panel"), both translated.
- `skipLink` — `false` removes the skip link. Default `true`.
- `asideToggle` — `false` removes the corner button for the aside sheet; open it yourself by setting `data-open` on the
  aside. Default `true`.
- `class` — extra class on the frame (`.m-shell`).

## Example

```tsx
import { AppShell, NavMenu, CommandPalette } from "march/ui";
import { Outlet } from "march/router";
import { home, users, settings } from "march/icons";

const items = [
  { id: "home", title: "Overview", href: "/", icon: home },
  { id: "customers", title: "Customers", href: "/customers", icon: users },
  { id: "settings", title: "Settings", href: "/settings", icon: settings },
];

// PageTitle is your own component; the palette's trigger turns compact on phones
export function App() {
  return <AppShell
    nav={<NavMenu items={items} />}
    header={<><PageTitle /><CommandPalette /></>}
    titleTemplate="%s · Acme Admin"
    features={{ readingProgress: false, connection: true }}>
    <Outlet />
  </AppShell>;
}
```

## Accessibility and keyboard

The skip link is the first Tab stop and appears when focused; Enter moves to `<main>`. Landmarks are real elements:
`<aside>` for the sidebar and the side panel, `<header>`, `<main>`, `<footer>`. With `routeFocus` (on by default),
focus moves to `<main>` after each route change and the new title is read out by a polite live region; nothing moves on
the first load. On narrow screens Escape closes the aside sheet and returns focus to its button, which carries
`aria-controls` and `aria-expanded`.

## Common mistakes

- Wrapping AppShell in your own component just to change defaults: derive one with
  `const DocsShell = AppShell.extend({ aside: <Toc />, features: { readingProgress: true } })`.
- Putting the page's title bar in `top`: `top` is for banners; the title belongs in `header` (it is the sticky one).
- Two AppShells nested by accident (one in the app, one in a route): the inner one skips the features the outer one runs,
  but both draw a sidebar. Use Page or `useLayout()` in routes.
- Changing a region prop later and expecting the frame to follow: regions are read once; change their content with
  `useLayout().set(slot, content)`, or pass a component that is reactive itself.
