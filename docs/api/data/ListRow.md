`ListRow` is the single row that lists are built from: something at the start (an icon, an avatar, a status dot, a
thumbnail), a title, an optional second line, and something at the end (a badge, a keyboard shortcut, an arrow, a
time). The same row becomes a link when you give it `href`, a button when you give it `onClick`, or a plain element
that takes any role (an option, a menu item, a tree item) when its list handles the behaviour. Menus, sidebars,
command palettes, file lists and trees in March all draw their rows with it, so they look and behave alike.

## When to use

- A row in a navigation list, a settings list, a contact list or search results: **ListRow**.
- A clickable card with a picture and a long text: **Card** (or ListRow with `direction="column"` for a small tile).
- A row of a data table with columns: **DataGrid**.
- A nested, expandable hierarchy: **Tree** / **TreeView** (they use ListRow for their rows).
- A light component that must not load the scrolling text: `PlainListRow` (internal, same props; long text is cut).

## How it works

`ListRow` runs once and picks its element from the props: `href` → a link (the router's `Link` when the app has a
router, else `<a>`); `onClick` without `as` → a `<button type="button">`; otherwise the element named by `as`
(default `<div>`). Inside it lays out four slots: `.m-listrow-lead`, `.m-listrow-text` (title and sub),
`.m-listrow-trail` and `.m-listrow-actions`.

- Every state prop (`active`, `selected`, `disabled`, `size`, `color`, `align`, `direction`, `indicator`, `tooltip`)
  accepts a value or an accessor; only the matching class or attribute updates.
- A plain-text title or sub that does not fit scrolls into view on hover or focus (OverflowText), and keeps scrolling
  while the row is active or selected. Whether the title is plain text is decided once when the row is built; a node
  is placed as it is. `overflow="ellipsis"` cuts the text, `"wrap"` lets it wrap.
- `actions` are controls that act on the row (delete, more). They are never put inside a link or a button (that would
  be invalid HTML): for a link / button row the component wraps both in `.m-listrow-wrap` and puts the actions beside
  the row; for a plain row they sit at its end.
- How `selected` is announced depends on the element: `aria-pressed` on a button, `aria-checked` for roles `radio`,
  `checkbox`, `menuitemradio`, `menuitemcheckbox`, `switch`, and `aria-selected` for `option`, `tab`, `treeitem`,
  `row`, `gridcell`. A plain element without a matching role gets only the look.
- `disabled` disables a button, removes a link's `href`, sets `aria-disabled` on other elements, and makes `onClick`
  do nothing.
- Every prop the row does not know (`role`, `aria-*`, `tabindex`, `data-*`, `id`, `ref`, `onKeyDown`…) goes to the
  row element, so a host list can run roving focus and keyboard handling on it.

## Props

- `lead` — the start slot: an icon from `march/icons`, short text (an emoji), or a node (Avatar, StatusDot, image).
- `title` — the main line: text (scrolls when it does not fit), a node or an accessor. Children are used when `title`
  is not given.
- `sub` — the second line, muted and smaller.
- `trail` — the end slot inside the row: a Badge, a Kbd, a Chevron, a time, a count.
- `actions` — controls for the row (IconButton…), beside a link / button row, at the end of a plain row.
- `href` — makes the row a link. `onClick` — makes it a button; with `as`, a click listener on that element.
- `as` — the element of a row that is neither a link nor a button: `"div"` (default), `"li"`, `"span"` (inside your
  own button), `"label"`, `"article"` (a tile), or `"button"` when the host attaches its own listeners.
- `titleAs` — `"h2"`…`"h6"`, `"p"`, `"div"`, `"span"` (default). A heading or paragraph wraps instead of scrolling.
  `subAs` — `"p"`, `"div"`, `"span"` (default).
- `direction` — `"row"` (default: lead beside the text) or `"column"` (a tile: lead above, trail under the text).
- `active` — the current row (this page, the highlighted option): tinted; a link gets `aria-current="page"` while true.
- `selected` — a chosen row: tinted and bolder, announced as described above.
- `disabled` — dimmed and unusable.
- `interactive` — hover look and pointer for a plain row whose host handles the click (a listbox option).
- `size` — `"xs"` (a status bar item), `"sm"`, `"md"` (default), `"lg"`.
- `color` — theme colour token of the active / selected tint. Default: the accent.
- `align` — `"center"` (default) or `"start"` (lead and trail at the top beside long wrapped text). In a column,
  `"center"` centres the tile.
- `overflow` — `"scroll"` (default), `"ellipsis"` or `"wrap"`. `marquee` — OverflowText options (`{ mode: "loop" }`).
- `indicator` — a bar at the start edge of the active row. Default `false`.
- `tooltip` — the native tooltip (the HTML `title` attribute; the `title` prop is the main line).
- `class` — extra classes on the row.

## Events

`onClick(event)` receives the `MouseEvent`; on a disabled row it is not called (and the default action is
prevented). Any other listener (`onKeyDown`, `onPointerDown`…) is passed straight to the row element.

## Example

```tsx
import { For } from "march";
import { ListRow } from "march/data";
import { Badge, Avatar, IconButton, Kbd } from "march/ui";
import { home, inbox, trash } from "march/icons";

function Sidebar(props: { path: string; unread: number; files: { id: string; name: string; size: string }[]; remove: (id: string) => void }) {
  return <nav>
    {/* links: active follows the current path, the trail shows a count */}
    <ListRow href="/" lead={home} title="Home" active={props.path === "/"} indicator />
    <ListRow href="/inbox" lead={inbox} title="Inbox" active={props.path === "/inbox"}
      trail={<Badge count={props.unread} />} />
    {/* a button row with a person */}
    <ListRow lead={<Avatar name="Deniz Kaya" size="sm" decorative />} title="Deniz Kaya" sub="online"
      onClick={() => console.log("open chat")} trail={<Kbd keys="mod+1" />} />
    {/* plain rows with an action beside the text */}
    <ul>
      <For each={props.files} key="id">{(file) =>
        <ListRow as="li" title={file().name} sub={file().size}
          actions={<IconButton icon={trash} label={`Remove ${file().name}`} onClick={() => props.remove(file().id)} />} />
      }</For>
    </ul>
  </nav>;
}
```

## Accessibility and keyboard

A row that navigates is a real link and a row that acts is a real `<button>`, so Tab, Enter and Space work and screen
readers announce them correctly. Controls in `actions` are separate focusable elements beside the row, never nested
inside it. A plain row takes the role its list needs (`option`, `menuitem`, `treeitem`…), and keyboard handling
belongs to that list (a listbox, Menu, Tree): pass `tabindex`, `ref` and `onKeyDown` through. The focus ring is drawn
inside the row. Scrolling text stops under reduced motion.

## Common mistakes

- Putting an IconButton in `trail` of a link row: a button inside a link is invalid and confuses screen readers. Use
  `actions`.
- Giving both `href` and `onClick` expecting a button: `href` wins, the row is a link (your `onClick` still runs).
- Passing `title` for the tooltip: `title` is the main line; the native tooltip is `tooltip`.
- Setting `selected` on a plain `div` row and expecting screen readers to know: add the matching `role`
  (`role="option"`), or use a button row.
- Expecting a title given as a node (`<b>Home</b>`) or an accessor that starts as a node to scroll: only plain text
  scrolls; a node is placed as it is, so cut it with `overflow="ellipsis"` or keep the title a string.
