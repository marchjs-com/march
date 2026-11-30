`HonestCompare` is a comparison table for a product page that does not hide where the product loses. Each cell is yes,
partly, no, or a short text. A row where another column scores higher than yours is marked "Behind" and always shows its
note (why, and what is planned). A summary counts the rows you are ahead in, level in and behind in, and a toggle shows
only the rows where you lose. Visitors trust a table that admits a weakness more than one that is all green ticks.

## When to use

- "Us versus the alternatives" on a pricing or product page, with honest verdicts: **HonestCompare**.
- Pricing plans side by side: `Pricing`.
- A data table with sorting, paging and selection: the `Table` module.
- A before / after picture: `BeforeAfter`.

## How it works

You give `columns` (`{ id, name }`) and `rows` (`{ label, values, note? }`, where `values` has one entry per column id).
The column whose id is `us` (or the id in the `us` prop) is your product; it is highlighted and scored against the others
with `compareRow` (see it for the scoring rules: `true` 2, `"partial"` 1, `false` 0, anything else is not scored).

- A row where you are behind gets the `is-behind` look, a "Behind" tag and its `note` row is always visible; a row
  where you are ahead gets an "Ahead" tag. Notes of other rows show too when you give them. `tags={false}` removes the
  tags.
- Cells: `true`, `false` and `"partial"` draw a check mark, a cross and a "Partly" mark (each with text for screen readers);
  `null` / `undefined` draw a dash; any other value (a string, number or node) is shown as it is.
- The **summary** says "Ahead in 3, even in 1, behind in 2." (`summary={false}` removes it). If at least one row is behind
  and `filter` is not `false`, a pill toggle "Only where we are behind" / "Show all rows" hides the other rows and notes.
- `renderCell(value, { row, column, us, verdict })` lets you draw a cell: return content, or `undefined` to keep the
  default mark. `verdict` is that row's score (`1`, `0`, `-1` or `null`).
- It is a real `<table>` with a caption, column and row headers. The caption is read by screen readers; `showCaption`
  also shows it. The table scrolls sideways in a focusable region when it is wider than its container.
- The rows and columns are read once when the component is created: for new data, create the component again (for
  example inside `<If>` or a keyed list).

## Props

- `columns`, `rows` (required) — the data. `us` — the id of your column (default `"us"`).
- `caption` — the table title (default "Comparison"). `showCaption` — show it on screen (default false).
- `summary` (default true), `filter` (default true), `tags` (default true) — the three optional extras.
- `labels` — every text the table writes: `yes`, `no`, `partly`, `ahead`, `behind`, `region`, `onlyBehind`, `showAll`,
  and `counts({ ahead, even, behind })`; the defaults are translated.
- `renderCell` — draw cells yourself. `class` — extra class on the root.

## Example

```tsx
import { HonestCompare } from "march/landing";

function Why() {
  return <HonestCompare
    caption="March compared with two alternatives"
    columns={[
      { id: "us", name: "March" },
      { id: "a", name: "Library A" },
      { id: "b", name: "Library B" },
    ]}
    rows={[
      { label: "No re-renders", values: { us: true, a: false, b: false } },
      { label: "Bundle size", values: { us: "partial", a: "partial", b: false } },
      {
        label: "Mobile renderer",
        values: { us: false, a: true, b: true },
        note: "Not built yet. The first version is planned for spring.",
      },
      { label: "Starting price", values: { us: "Free", a: "Free", b: "$20" } },
    ]}
  />;
}
```

## Accessibility and keyboard

The scrolling area is a focusable `region` named "Comparison table" (`labels.region`), so keyboard users can scroll a wide
table with the arrow keys. Marks carry text ("Yes", "No", "Partly"). The summary is plain text; the toggle is a button
with `aria-pressed`.

## Common mistakes

- No column with the id `us`: nothing is scored and no row is tagged. Set `us` or name your column `us`.
- Putting "Yes" as a string: it is not scored. Use `true`, `false` or `"partial"` for cells you want counted.
- Hiding the note on a behind row: the note is the point; say why and what is next.
