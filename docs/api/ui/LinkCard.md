`LinkCard` is a card whose whole surface is one link: the tiles on a dashboard home or a settings index that each lead
to a section ("Members — search and manage", "Billing — invoices and plans"). It lays out an icon in a tinted tile (or
your own lead, such as an avatar), a one-line title, a description, a small text at the end (a count, a status) and
an arrow that slides in on hover and keyboard focus. Because it is a single `<a>`, the whole card is clickable,
middle-click opens it in a new tab, and screen readers read it as one link.

## When to use

- An entry point to another page, shown as a card in a grid: **LinkCard**.
- A card with several actions or links inside (buttons, menus): a **Card** with its own buttons; a link cannot hold
  other interactive elements.
- A row in a list that navigates: **ListRow** with `href`.
- A plain text link inside a sentence: the router's **Link**.

## How it works

LinkCard runs once and returns the router's `Link` with class `m-link-card`. That gives it client-side navigation
inside the app (no page reload), prefetching of the target page on hover or focus, and `aria-current="page"` plus the
`active` class when the current route is the card's `href` or below it. An address with a scheme (`https://…`,
`mailto:…`) is followed by the browser as usual.

- The start: `lead` (any node) wins; otherwise `icon` is drawn in an `IconTile` with `tone` (default `"primary"`).
  `color` puts a theme colour token on that tile and wins over `tone`. With neither, there is no start part.
- The title goes through `OverflowText`: it stays on one line and, when cut, scrolls on hover.
- `title`, `description` and `meta` accept text, a node or an accessor; accessors update in place.
- Every prop LinkCard does not know is passed to the link: `target`, `rel`, `prefetch`, `exact`, `replace`, `data-*`,
  `aria-*`. For a side effect on click (analytics), use `on:click`: the link sets its own `onClick` for navigation,
  which replaces a plain `onClick` you pass.

## Props

- `href` — the destination: an app route (`"/members"`) or a full URL. Required.
- `title` — the main text, one line. Required.
- `description` — a line or a paragraph under the title, wraps normally.
- `icon` — an icon from `march/icons` (or an icon name) drawn in the tile.
- `tone` — the tile's tone: `"primary"` (default), `"neutral"`, `"success"`, `"warn"`, `"danger"`, `"info"`,
  `"violet"`, `"pink"`, `"teal"`. Accepts a signal.
- `color` — a theme colour token for the tile (for example `"brand-orange"`); wins over `tone`.
- `lead` — your own start content instead of the tile (an `Avatar`, a picture).
- `meta` — small muted text at the end, in tabular digits (a count, "Beta").
- `arrow` — `true` (default) the up-right arrow shown on hover and focus, `false` none, or your own node.
- `class` — extra classes on the link.

## Example

```tsx
import { LinkCard, Avatar } from "march/ui";
import { users, wallet, settings } from "march/icons";

function AdminHome(props: { members: () => number; team: { name: string; href: string } }) {
  return <div sx={{ cols: 3, gap: 3 }}>
    {/* meta is an accessor: the count stays live */}
    <LinkCard href="/members" icon={users} title="Members" description="Search, invite and manage roles"
      meta={() => props.members()} />
    <LinkCard href="/billing" icon={wallet} tone="success" title="Billing" description="Invoices and plans" />
    {/* own lead instead of the icon tile, no arrow */}
    <LinkCard href={props.team.href} lead={<Avatar name={props.team.name} />} title={props.team.name} arrow={false} />
    {/* extra props go to the link: open the docs in a new tab */}
    <LinkCard href="https://marchjs.com/docs" target="_blank" rel="noopener" icon={settings} title="Docs" />
  </div>;
}
```

## Accessibility and keyboard

One `<a>`, so it is one Tab stop and opens with Enter. Its accessible name is its text: title, description and meta
together; the tile and the arrow are decorative (`aria-hidden`). Keep the description short, since it is read every
time. The focus ring is the link's own, and the arrow appears on keyboard focus as on hover; it mirrors in
right-to-left text. With reduced motion the card does not lift and the arrow does not slide.

## Common mistakes

- Putting a `Button` or another link inside `description` or `meta`: interactive elements inside a link are invalid
  and confuse screen readers. Use a Card with separate buttons.
- Navigating yourself in a click handler next to `href`: the link already navigates. Use `on:click` only for side
  effects, and `target="_blank"` (or a middle click) for a new tab.
- Expecting the title to wrap: it is one line by design. Put longer text in `description`.
- Setting both `icon` and `lead`: `lead` wins and the icon is not drawn.
