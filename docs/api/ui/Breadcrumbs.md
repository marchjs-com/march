`Breadcrumbs` shows where the person is as a path of steps: `Projects › hadi › src › app.ts`, or
`Shop › Shoes › Running`. Each step (a crumb) can be a link back up the path, a button that runs your code, or a small
menu of the items that sit beside it, so a person can jump from `app.ts` to another file in the same folder without
going up first. When the path is wider than its space, the middle crumbs fold into a "…" menu while the first and the
last stay visible.

## When to use

- A location inside a hierarchy (folders, categories, nested settings) that people move up and across:
  **Breadcrumbs**.
- Sibling pages at the same level that people switch between: **Tabs**.
- The app's main navigation: **NavMenu** / **NavSidebar**; Breadcrumbs only adds the "you are here" path to it.
- Progress through ordered stages of a task (cart › address › payment): **Steps** or **Stepper**.

## How it works

Breadcrumbs runs once and renders `<nav><ol>…</ol></nav>`. `items` may be an array or an accessor; when it changes
the list is rebuilt. Labels may be accessors and update in place.

- The **last** crumb is the current place: it is plain text with `aria-current="page"`, even if it has `href` or
  `onSelect` (a link to the page you are on is useless). It still becomes a menu when it has `siblings`.
- Any other crumb with `href` renders a ghost `Button` with that `href` (a router `Link` inside the app, a plain `<a>`
  for external addresses); with `onSelect` it is a ghost button that calls it; with neither it is plain text.
- A crumb with `siblings` is a `Menu` trigger (with a small down chevron, see `caret`). Each sibling
  `{ id, label, icon?, sub?, href?, onSelect?, current? }` becomes a menu item: `href` makes it a link (middle click
  opens a new tab), `onSelect` an action, `sub` a second quieter line, and `current: true` marks the one the path goes
  through now. `siblings` may be an accessor, read when the menu opens, so you can load them lazily.
- Collapse: an observer measures the crumbs whenever the nav resizes. If they do not fit, crumbs are hidden in this
  order: the ones nearest the start first, then the rest of the middle; the last crumb is kept longest, then the
  first. Hidden crumbs appear, in order, in a "…" menu right after the first crumb (as links or actions; their
  `siblings` are not shown there). `collapse={false}` turns this off and the path is clipped instead.
- A long label is clipped with `OverflowText` instead of pushing the layout.

## Props

- `items` — the crumbs, root first: `{ id, label, icon?, href?, onSelect?, siblings? }`. Array or accessor. Required.
- `label` — accessible name of the `<nav>`. Default `"Path"` (translated).
- `separator` — what stands between crumbs: the chevron (default), your own icon, a short text such as `"/"`, a
  `() => node` function, or `false` for nothing. The default chevron points in the reading direction (mirrored in
  right-to-left text).
- `collapse` — `true` (default): the middle folds into the "…" menu when narrow. `false`: no folding.
- `ellipsis` — content of the "…" trigger (a text or a node). Default `"…"`.
- `caret` — the mark after a crumb that opens a menu: a down chevron (default), your own icon, or `false`.
- `labels` — `{ more?, goTo? }`: the accessible name of the "…" menu (default "Hidden path parts") and a function
  `(name) => string` naming a sibling menu (default "name: go to").
- `class` — extra class on the `<nav>`.

## Events

No events of its own. Crumbs call their `onSelect()`; siblings call their `onSelect()`; links navigate.

## Example

```tsx
import { Breadcrumbs } from "march/ui";
import { folder, fileText } from "march/icons";

function FilePath(props: { file: () => string; open: (path: string) => void; listDir: (dir: string) => string[] }) {
  // siblings is an accessor: the folder is listed only when the menu opens
  const siblings = () => props.listDir("src").map((name) => ({
    id: name, label: name, icon: fileText, current: name === props.file(), onSelect: () => props.open(`src/${name}`),
  }));
  return <Breadcrumbs
    label="File path"
    separator="/"
    items={[
      { id: "root", label: "hadi", icon: folder, onSelect: () => props.open("") },
      { id: "src", label: "src", icon: folder, href: "/files/src" },
      // the last crumb: current place, and a menu of the other files in the folder
      { id: "file", label: () => props.file(), icon: fileText, siblings },
    ]}
  />;
}
```

## Accessibility and keyboard

A `<nav>` landmark named by `label`, holding an ordered list, so screen readers announce the number of steps. The
current crumb carries `aria-current="page"`. Separators and the caret are `aria-hidden`. Link and button crumbs are
in the Tab order and work with Enter (and Space for buttons). Menu crumbs and the "…" trigger are menu buttons:
Enter or Space opens the menu (↓ opens it on the first item, ↑ on the last), arrows move through items, Escape
closes it and returns focus to the crumb. Each menu has an accessible name (`labels.more`, `labels.goTo`).

## Common mistakes

- Putting the current page first: the order is root → current; the **last** item is treated as the current page.
- Expecting the last crumb's `href` to render a link: it is ignored there on purpose.
- Building a huge `siblings` array for every crumb up front: pass an accessor so it is built when the menu opens.
- Expecting a folded crumb to keep its siblings menu: inside the "…" menu it is a plain link or action. If the
  sibling jump matters on narrow screens, keep that crumb last or turn `collapse` off.
- Styling separators with CSS content: use `separator` (`"/"`, an icon, or `false`).
