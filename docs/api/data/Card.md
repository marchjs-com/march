`Card` is a framed surface that holds one piece of content: a project, a product, a chart, a settings group, a post.
It has up to three areas: an optional **header** with a title, a subtitle and actions on the right; the **body** with
your children; and an optional **footer** strip. Background, border, radius, shadow and inner padding come from the
theme, so cards look the same across the app without any CSS of your own.

## When to use

- A self-contained block on a dashboard or in a grid of items: **Card**.
- A card whose whole surface is a link to another page: **LinkCard**.
- A key number with its label and trend: **StatTile** (it can sit inside a Card).
- A section of a page that should not look like a box: a plain element, or `<Card plain>` when you still want the
  header / body / footer structure.
- Content over the page (a dialog, a popover): **Dialog** or **Popover**, not a Card.

## How it works

`Card` runs once and returns a `<section class="m-card">` (or the tag in `as`). Inside:

- a header, drawn only when `title`, `subtitle` or `actions` is given when the card is created. It is a PanelHeader:
  the title is an `<h3>` (so the card can be reached with heading navigation), the subtitle a smaller line below, and
  the actions sit at the end of the row. `action()` objects in `actions` become buttons that run, confirm and report
  the action; plain nodes are placed as they are.
- the body, `<div class="m-card-body">`, with your children. It has `min-width: 0`, so long content does not push the
  card wider than its column.
- a `<footer class="m-card-foot">`, drawn only when `footer` is given.

`title`, `subtitle`, `actions` and `plain` may be signals or accessors and update in place. Any other attribute
(`id`, `aria-*`, `data-*`, event handlers like `onClick`) goes to the root element. Padding grows a little on themes
with rounder corners (`--m-radius-pad`), so content never crowds the corners.

## Props

- `title` — the header title (text or a node).
- `subtitle` — a smaller line under the title.
- `actions` — `action()` objects or nodes at the end of the header (an array, a single item, or an accessor).
- `footer` — content of the footer strip under the body.
- `children` — the body.
- `as` — the root tag. Default `"section"`; use `"article"` for a post or a product, `"li"` inside a list.
- `flush` — removes the body's padding (for a table or a list that reaches the edges); the header then gets a divider
  line under it.
- `plain` — removes the frame (background, border, radius, shadow) but keeps the structure: a feed of posts, a bare
  layout.
- `class` — extra classes on the root.

## Example

```tsx
import { Card, Badge } from "march/data";
import { Button, action } from "march/ui";

function ProjectCard(props: { project: { id: string; name: string; owner: string; status: string } }) {
  // an action() in the header becomes a button that asks first, shows its busy state and reports the result
  const archive = action("Archive", () => api.archive(props.project.id), { confirm: "Archive this project?" });
  return <Card
    as="article"
    title={props.project.name}
    subtitle={`Owner: ${props.project.owner}`}
    actions={[archive]}
    footer={<Button variant="link" href={`/projects/${props.project.id}`}>Open project</Button>}
  >
    {/* the body: anything you like */}
    <Badge tone="success" dot>{props.project.status}</Badge>
  </Card>;
}
```

## Accessibility and keyboard

The card itself is a landmark-free container (`<section>` without a name is not announced as a region). The title is
an `<h3>`, so screen-reader users can jump between cards by heading; pick `as` to match the meaning (`article` for a
self-contained item). Action buttons in the header are ordinary buttons in the Tab order. The card is not focusable
itself; if the whole card should be clickable, use LinkCard.

## Common mistakes

- Adding a header later: the header is created only if `title`, `subtitle` or `actions` was given when the card was
  made. Pass an accessor (`title={() => $name}`) instead of adding the prop later.
- Putting an `onClick` on a Card to make it a link: keyboard users cannot reach it. Use LinkCard.
- Nesting cards inside cards for spacing: use `plain` on the inner one, or a Stack.
- Setting padding with CSS on `.m-card` for a table: use `flush`.
