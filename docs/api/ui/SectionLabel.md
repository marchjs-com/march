`SectionLabel` is the small heading above a group of items inside a panel: "RECENT" in a command palette, "FAVORITES"
in a sidebar, "TYPOGRAPHY" in a property inspector. It is small, uppercase with wide letter spacing and drawn in the
faint text colour, so it names a group without competing with the items. Optional parts: an icon before the text, a
count after it, a thin rule that fills the row and an actions slot at the end (an "Add" button, a "See all" link).
Using it everywhere gives every menu and panel the same group heading.

## When to use

- The title of a group inside a menu, list, sidebar, palette or inspector: **SectionLabel**.
- The heading of a page section or a card: a real heading (`<h2>`, **PanelHeader**, a Card's title) at normal size.
- A bar with a title and tools at the top of a panel: **PanelHeader**.
- A label for one form control: **Field** (its `label`).

## How it works

`SectionLabel` runs once and returns one element (a `div` unless `as` says otherwise) with the class
`m-section-label` and `m-section-label-sm` / `-md`. Inside, in order: the icon (`.m-section-label-icon`), the text
(`.m-section-label-text`, one line, cut with an ellipsis when too long), the count (`.m-section-label-count`, tabular
digits), the rule (`.m-section-label-rule`, `aria-hidden`) and the actions (`.m-section-label-actions`, pushed to the
end; it keeps normal case and spacing so buttons inside look normal).

- `label`, `count`, `actions`, `upper`, `size` and `rule` accept accessors / signals and update in place.
- Uppercase is only CSS `text-transform`; the text in the DOM stays as you wrote it.
- Props SectionLabel does not know (`id`, `role`, `aria-*`, `data-*`, event handlers) go to the root element.
- With the common prop `m:color`, the text takes that colour token instead of the faint grey.

## Props

- `label` / `children` — the text. `label` wins when both are given; it may be an accessor.
- `as` — the root element: `"div"` (default), `"p"`, `"span"`, `"legend"`, `"li"`, or a heading `"h2"`–`"h6"`.
- `icon` — an icon before the text: an icon object from `march/icons`, an emoji or any node. Decorative.
- `count` — a number or node after the text: how many items the group has. Accessor works (`count={$items.length}`).
- `actions` — content at the end of the row: a small IconButton, a link.
- `upper` — uppercase with wide tracking, default `true`; `false` keeps the text as written.
- `size` — `"sm"` (default, for menus and dense panels) or `"md"` (slightly larger, for roomy sidebars).
- `rule` — `true` draws a thin line after the text that fills the row. Default `false`.
- `class` — extra classes on the root.

## Example

```tsx
import { SectionLabel, IconButton } from "march/ui";
import { For } from "march";
import { star, plus } from "march/icons";

function FavoritesGroup(props: { items: () => { id: string; name: string }[]; add: () => void }) {
  return <section aria-labelledby="fav-label">
    {/* the label names the list for screen readers through its id */}
    <SectionLabel id="fav-label" icon={star} count={props.items().length}
      actions={<IconButton size="sm" variant="ghost" icon={plus} label="Add favorite" on:click={props.add} />}>
      Favorites
    </SectionLabel>
    <ul>
      <For each={props.items} key="id">{(it) => <li>{it().name}</li>}</For>
    </ul>
  </section>;
}

// a real heading in an inspector, written as typed, with a rule to the edge
const TypographyHeading = () => <SectionLabel as="h3" upper={false} size="md" rule>Typography</SectionLabel>;
```

## Accessibility and keyboard

Pick the element with `as`, because the look does not decide the meaning: a heading level (`h2`–`h6`) when the label
starts a section people navigate by headings; `legend` as the first child of a `<fieldset>`; `li` with
`role="presentation"` for a group title inside a listbox or menu list; a plain `div` with an `id` when the group points
to it with `aria-labelledby`. Screen readers read the text as written, not in capitals. The icon and the rule are
decorative. The label itself is not focusable; buttons in `actions` are.

## Common mistakes

- Writing the text in capitals (`"FAVORITES"`): screen readers may spell it letter by letter. Write "Favorites" and let
  `upper` style it.
- Using it as a page title: it is deliberately small and faint; use a heading component there.
- Leaving it a `div` inside a `<ul role="listbox">`: a listbox may only contain options and groups; use
  `as="li" role="presentation"` there.
- Adding your own margin and letter-spacing CSS to match "the other labels": use SectionLabel everywhere instead.
