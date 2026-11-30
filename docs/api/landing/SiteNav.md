`SiteNav` is the top bar of a website: the brand on one side, the page links in the middle, buttons (sign in, a main
call to action) on the other, and on narrow screens a menu button that opens the links in a drawer. It stays at the top
while the page scrolls and can change with the scroll: start see-through over a hero image and turn solid glass, shrink to
a lower bar, or slide away when the visitor scrolls down and return when they scroll up. A soft pill follows the pointer
under the links and rests on the current page.

## When to use

- The header of a marketing or documentation site: **SiteNav**.
- The matching footer: **SiteFooter**.
- Navigation inside an application (sidebar, tabs, breadcrumbs): **NavSidebar**, **Tabs**, **Breadcrumbs**.
- A set of buttons only, no site chrome: **ButtonGroup** or a **OverflowToolbar**.

## How it works

It renders a `<header>` with the brand, a `<nav>` of links, an actions slot and the menu button. The scroll state is two
signals (`scrolled`, `hidden`) that toggle classes (`is-scrolled`, `is-hidden`) which the CSS turns into the look.

- **Modes.** `solid` (default) is always opaque; `transparent` has no background until scrolled more than `threshold`
  pixels (default 12), then becomes glass; `floating` is a centred glass pill. With `shrink` (default) the bar is lower
  once scrolled; `hide` slides it away when the user scrolls down and back on scroll up.
- **Scroll source.** By default the page. If your site scrolls inside a container, pass it as `source` (an element, or
  a function returning it, read once the bar is mounted).
- **Links.** `{ label, href, active? }`. `active` (a boolean or an accessor) marks the current page with
  `aria-current="page"`; keep it live with your router or a scroll spy. A link whose `href` starts with `#` scrolls to
  that section itself (smoothly unless motion is reduced) and, if the section is not in the document yet (lazy
  sections), scrolls down in steps until it appears, up to 12 tries. This works under a hash router too.
- **Pill.** A pill slides under the hovered or focused link and returns to the current one; mirrored in RTL. `pill={false}`
  removes it; `pillColor` tints it.
- **Mobile.** When there are links and `menu` is not `false`, a menu button opens a Drawer (from `drawerSide`, default
  right) listing the links and the same `actions`. Choosing a link closes it first, then navigates.
- `onNavigate(href)` is called for every link choice, desktop or drawer.

## Props

- `brand` — Brand props, a name or a node (required).
- `links`, `actions`, `mode`, `shrink`, `hide`, `threshold`, `source`, `sticky` (default true), `onNavigate`.
- `pill`, `pillColor`, `menu`, `menuIcon`, `drawerSide` (`"left"` | `"right"`).
- `labels` — `{ main, openMenu, menu }`: the navigation's accessible name ("Main"), the menu button's name ("Open menu")
  and the drawer title ("Menu").
- `class` — extra class on the header.

## Example

```tsx
import { SiteNav } from "march/landing";
import { Button } from "march/ui";

function Header() {
  let $section = "features";
  return <SiteNav
    brand={{ name: "HADİ", href: "/" }}
    mode="transparent"
    hide
    links={[
      { label: "Features", href: "#features", active: () => $section === "features" },
      { label: "Pricing", href: "#pricing", active: () => $section === "pricing" },
      { label: "Docs", href: "/docs" },
    ]}
    actions={<><Button variant="ghost" href="/login">Sign in</Button><Button variant="primary" href="/signup">Get started</Button></>}
    onNavigate={(href) => console.log("go", href)}
  />;
}
```

## Accessibility and keyboard

The links are in a `<nav aria-label="Main">`. The current page carries `aria-current="page"`. The pill follows keyboard
focus as well as the pointer. The menu button is an IconButton named "Open menu", and the Drawer traps focus, closes with
Escape and returns focus. Hidden-on-scroll bars come back as soon as the user scrolls up.

## Common mistakes

- Using `mode="transparent"` over a light page without a hero: the text has no contrast until scrolled.
- Not keeping `active` in step with the route: the pill and `aria-current` stay on the first page.
- Scrolling inside a container but forgetting `source`: the bar listens to the page and never reacts.
- Setting `hide` on a bar with a drawer menu you need on top: the bar hides during scroll only; keep key actions elsewhere.
