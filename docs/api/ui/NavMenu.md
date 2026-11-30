`NavMenu` is the sidebar navigation of a large app: dozens of pages, sorted into groups ("Admin", "Billing"), with a
filter box on top. You hand it a flat list of pages, each with a title, an address and optionally a group, icon and
count badge; it builds the grouped list, highlights the page you are on from the router's path, lets people pin their
favourite pages and remembers the last ones they visited. On screens narrower than 900px the menu moves into a drawer
opened by a menu button, and the pages are also offered in the command palette.

## When to use

- The main navigation of an app with many pages and the router: **NavMenu**.
- A richer app sidebar (sections, account area, more layout control) on the same drawer: **NavSidebar**.
- An editor's icon strip that switches side views: **ActivityBar**.
- A few top-level pages in a header: plain router **Link**s or **Tabs**.
- The path to the current page inside a hierarchy: **Breadcrumbs** (often next to a NavMenu).

## How it works

NavMenu runs once and renders a wrapper with the menu button and a `<nav>`. It needs the router: the active item is
computed from `path()`, and rows are router links.

- **Items.** `items` is an array or an accessor; `null`, `undefined` and `false` entries are skipped, so you can write
  `isAdmin && { … }`. An item is dropped while `hidden` is true or `can` fails (the same `can()` check as `<Can>`).
- **Groups and order.** Items without `group` come first as a plain list; the others are grouped under a heading
  button that collapses and expands the group. With `sort="alpha"` (default) items and groups are sorted by title with
  the active locale's collation (`Ç` after `C`, `10` after `9`); `"none"` keeps your order; a function compares items.
- **Active item.** The item whose `href` (query ignored) equals the path, or is the longest prefix of it, is active.
  `/users/42` activates `/users`. Its row gets `aria-current="page"`.
- **Pinned and Recent.** The star next to every row pins it (at most `maxPinned`, the oldest drops out). Each visited
  item that belongs to a group is added to Recent (at most `maxRecent`), except the page you are on. Both blocks show
  above the groups.
- **Filter.** Typing ranks the items by title, keywords and group name, ignoring case and accents (`ü` matches `u`,
  `I` matches `ı`). Enter opens the first result, Escape clears the box.
- **Persistence.** Pins, recents, collapsed groups and the rail state are saved in `localStorage` under `storageKey`.
  Use different keys for two menus.
- **Narrow screens.** Under 900px wide the `<nav>` leaves the page and opens in a `Drawer` from the menu button (the
  Drawer code is loaded on the first open). Navigating closes it.
- **Rail.** With `collapsible`, a button in the brand row shrinks the sidebar to icons; rows then show their title as
  a tooltip.
- **Command palette.** Unless `palette={false}`, the visible items are registered as pages of the command palette.

## Props

- `items` — `{ id, title, href, icon?, group?, badge?, keywords?, can?, hidden? }[]`, or an accessor. Required.
- `brand`, `footer` — nodes for the top (logo, product name) and bottom (user, version) of the menu.
- `filter` — `false` removes the filter box. Default `true`.
- `collapsible` — show the button that collapses the sidebar to an icon rail. Default `false`.
- `groupsCollapsed` — groups start closed; the group of the active page opens itself. Default `false`.
- `groupIcons` — `{ "Billing": wallet }`: heading icons, also the icon of the group's items that have none.
- `sort` — `"alpha"` (default), `"none"` / `false`, or `(a, b) => number`.
- `maxPinned` / `maxRecent` — default `8` / `5`; `maxRecent={0}` removes the Recent block.
- `pins` — `false` removes the stars and the Pinned block. Default `true`.
- `icons` — own marks for `menu`, `pin`, `pinned`, `chevron`, `search`, `rail`; `chevron: false` / `search: false`
  drop them.
- `labels` — own texts: `filter`, `filterPlaceholder`, `noMatches`, `pinned`, `recent`, `menu`, `expandSidebar`,
  `collapseSidebar` (strings or accessors) and `pin(title)` / `unpin(title)` for the star's name.
- `label` — accessible name of the `<nav>`. Default `"Main"` (translated).
- `palette` — `false`: do not register the pages with the command palette.
- `storageKey` — the `localStorage` key. Default `"m.nav"`.
- `class` — extra class on the wrapper.

## Example

```tsx
import { NavMenu } from "march/ui";
import { inbox, users, wallet, settings } from "march/icons";

function AppMenu(props: { unread: () => number }) {
  return <NavMenu
    brand={<strong>Acme</strong>}
    collapsible
    groupIcons={{ Billing: wallet, Admin: settings }}
    items={[
      // the badge follows the accessor
      { id: "inbox", title: "Inbox", href: "/inbox", icon: inbox, badge: props.unread },
      { id: "invoices", title: "Invoices", href: "/billing/invoices", group: "Billing", keywords: "receipts" },
      { id: "plans", title: "Plans", href: "/billing/plans", group: "Billing" },
      // shown only while the signed-in user has this permission (setAccess)
      { id: "users", title: "Users", href: "/admin/users", icon: users, group: "Admin", can: "users.manage" },
    ]}
  />;
}
```

## Accessibility and keyboard

A `<nav>` landmark named by `label`. Rows are links in the Tab order; the active one has `aria-current="page"`. Group
headings are buttons with `aria-expanded` and `aria-controls`; the pin star is a toggle button with `aria-pressed`
and a name such as "Pin Invoices". The filter is a labelled search box: Enter opens the first result, Escape clears
it. On narrow screens the menu button is labelled, and the drawer traps focus and closes with Escape or the scrim.

## Common mistakes

- Using it without a router: the active item comes from the router's path, and rows are router links.
- Giving two items the same `id`: pins and recents are stored by id, so they would point to one page.
- Hiding pages with CSS: use `hidden` or `can` so they also leave the filter, pins and the palette.
- Putting secret pages behind `can` only: it hides the link; the server must still refuse the request.
- Two NavMenus with the default `storageKey`: they overwrite each other's pins and groups.
