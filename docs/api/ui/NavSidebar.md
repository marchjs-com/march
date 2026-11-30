`NavSidebar` is the side menu of an application: an app title at the top, a search box, optional featured items with live
badges, the pages you visited recently, and all the pages grouped into collapsible categories. You describe the menu
as a list of items (`id`, `label`, `href` or `onSelect`, `group`, ...); the component sorts them, tracks which one is
the current page, lets people search them, remembers what was open, and turns into an icon rail or a drawer when space
is short.

## When to use

- The main navigation of an app or a documentation site with more than a handful of pages and several categories:
  **NavSidebar**.
- A few top-level links in a horizontal bar: **NavMenu** or **Tabs**.
- A tree of files or records people expand and select: **TreeView**.
- A menu that appears on click and goes away: **Menu** / **Dropdown**.
- Jumping anywhere with a keyboard prompt: **CommandPalette**. NavSidebar can feed it (see `hotkey` and `palette`).

## How it works

`items` is the one required prop and is reactive (pass an accessor or a signal-backed value): items that are `false`,
`null`, `hidden` or fail their `can` permission check are dropped before anything is drawn.

- **Grouping and order.** An item's `group` is its category; items without a group are listed loose. Categories
  sort alphabetically (`groupOrder`: `"alpha"`, `"none"`, or an array of names to put first) and so do the items inside
  them (`itemOrder`). An item with `parent` set to another item's `id` is listed indented under it and folds with it.
- **Current page.** For items with an `href` the longest href matching the current router path (or a path below it)
  is the active item (`aria-current="page"`); its category opens on the first visit. An item with only `onSelect` becomes
  active when you pick it.
- **Choosing.** An `href` item navigates through the router; an `onSelect` item runs the callback (with an `href` as
  well, both happen). Chosen items go to the "Recent" list (`recent`, default 5, `0` turns it off).
- **Search.** The search box filters across all items, tolerating typos, and matches the label, `keywords`, group and
  `sub`. Escape clears it. `hotkey` decides what Ctrl/Cmd+K does: `"focus"` (default) focuses the box, `"palette"` only shows the hint because a
  CommandPalette owns the key, `false` removes shortcut and hint. Unless `palette={false}`, href items are also offered
  to the command palette.
- **Remembered state.** Open categories, recent visits, the icon-rail choice and the width are saved to `localStorage`
  under `storageKey` (default `"m.sidebar"`); use a different key for each sidebar on a site.
- **Narrow screens.** The menu moves into a Drawer opened by a menu button (`menuButton`, `sheetSide`); or set
  `menuButton={false}` and drive it with `open` / `onOpenChange`.

## Props

- `items` — the entries (see above); each has `id`, `label`, `sub`, `icon`, `href`, `onSelect`, `badge` (a count that hides at 0,
  or a short text), `badgeTone`, `group`, `keywords`, `can`, `hidden`, `parent`.
- `title`, `subtitle`, `footer` — header and footer content. `featured` — highlighted items on top.
- `defaultOpen` — categories open on a first visit: `"active"` (default), `"all"`, `"none"`. `visibleGroups` — list only
  these categories (the others stay searchable).
- `collapsible` — a button collapses to an icon rail; `collapseBelow` — dragging narrower than this many px does it.
  `resizable` with `width`, `minWidth` (200), `maxWidth` (480), `persist`, `onResize` — a drag handle on the inner edge.
- `search`, `headings`, `expandAll`, `groupCounts`, `groupHeads`, `nestedSubs`, `groupIcons` — show or hide the parts
  of the list. `itemSize` (`"md"` / `"lg"`), `subOverflow` (`"scroll"`, `"marquee"`, `"ellipsis"`) — row look.
- `subMenus` (`"inline"` or `"flyout"`) with `pinCurrent` — how pages under an item open; `floating`, `glass` — card and
  frosted looks.
- `labels`, `label`, `placeholder`, `shortcut` — texts and the shortcut (default `"mod+k"`). `class` — on the wrapper.

## Example

```tsx
import { NavSidebar, type NavSidebarItem } from "march/ui";
import { home, settings, users } from "march/icons";

const items: NavSidebarItem[] = [
  { id: "home", label: "Overview", href: "/", icon: home },
  { id: "inbox", label: "Inbox", href: "/inbox", badge: 3, badgeTone: "danger", group: "Work" },
  { id: "team", label: "Team", href: "/team", icon: users, group: "Work", keywords: "people members" },
  { id: "prefs", label: "Preferences", href: "/settings", icon: settings, group: "Account" },
  // an item with no href runs a callback instead of navigating
  { id: "help", label: "Help", group: "Account", onSelect: () => openHelp() },
];

function Shell() {
  return <NavSidebar title="Acme" subtitle="Admin" items={items} collapsible resizable storageKey="m.acme.nav" />;
}
```

## Accessibility and keyboard

The menu is a `<nav>` landmark (named by `label`, default "Main"); the current page has `aria-current="page"`; the
search results are a labelled list. Up / Down / Home / End move between rows, Right opens a category (or an item with
pages under it) and Left closes it or, on an item, goes back to its category, Enter activates, and typing in the
search box filters. In the icon rail each row gets a tooltip with its label. The resize grip is keyboard operable
(Left / Right / Home / End).

## Common mistakes

- Using the same `storageKey` for two sidebars: they overwrite each other's open categories.
- Giving items without a unique `id`: ids tie rows, recent visits and parents together.
- Expecting `hidden` or `can` to only dim an item: it removes it from the menu, the search and the palette.
- A `parent` id that is not in the list: the child is shown at the top level instead of disappearing.
