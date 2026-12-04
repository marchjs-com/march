# Spreadsheet

Cells, formulas and formats, the way people expect a sheet to work. The engine is `march/sheet` (A1 references,
a formula parser, a dependency graph that recalculates only what depends on a change, `#CYCLE!` for loops, numbers and
dates read and written in the app's language); the grid is `DataGrid` (virtual rows **and** columns, pinned row numbers,
column resize), driven through its `api`. Over the grid sit the selection frame with its fill handle, the in-cell editor
and, when people work together, everyone else's selection with their name.

```tsx
import { Spreadsheet } from "march/office";

<Spreadsheet bind:cells={$budget} rows={60} cols={8} />
<Spreadsheet cells={{ A1: { v: "Gelir" }, B1: { v: 1250 }, B2: { f: "B1*1.2", s: { fmt: "currency" } } }} readonly />
<Spreadsheet collab={room} />                       // createCollab({ base: { cells: {} }, transport })
```

The value is a plain object of cells by address: `{ v }` a value (number, text, boolean), `{ f }` a formula without
the "=", `s` its look (`b`, `i`, `u`, `align`, `fmt`: `"number" | "percent" | "currency" | "date" | "text"`, `dec`,
`color` / `fill` theme tokens, `wrap`). Typing works as in any sheet: `1.250,5` is a number in Turkish, `12%` a
percent, `₺90` a currency, `25.11.2026` a date, `=SUM(B2:B9)` a formula, `'0012` text.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `cells` / `bind:cells` | `SheetCells` / signal | `{}` | the sheet; `onChange(cells)` after every change |
| `rows` / `cols` | number | `100` / `26` | grid size (grows to the data) |
| `functions` | `{ NAME: (args, ctx) => value }` | — | your own functions next to SUM, AVERAGE, MIN, MAX, IF, IFERROR, ROUND, CONCAT, TODAY… |
| `locale` / `currency` | string | app language / `"TRY"` | how numbers and dates read and show |
| `formulaBar` | boolean | `true` | name box (type `B12` or `A1:C9` to jump) and the formula field |
| `toolbar` | boolean / `("history" \| "style" \| "format")[]` | `true` | undo / redo, bold / italic / strikethrough, number format, decimals |
| `statusBar` | boolean | `true` | sum, average and count of a selected range |
| `frozenRows` | number | `0` | header rows that stay in view |
| `columnWidth` / `rowHeight` / `height` | px / `{ A: 160 }` | `112` / `32` / `420` | sizes |
| `readonly` | boolean | `false` | look only |
| `collab` | `Collab<{ cells }>` | — | work together (march/collab): each cell is its own field, others' selections show with their names |
| `history` | `UndoStack` | own (or the collab's) | where undo steps go |
| `contextMenu` | boolean | `true` | right-click: insert / delete rows and columns, alignment, clear |
| `onSelect` | `(range) => void` | — | the selection changed |
| `labels` | `SpreadsheetLabels` | translated | every text it writes, number format names, spoken announcements |
| `motion` | `true` / `false` / easing / `{ duration, easing }` / `(el, kind) => …` | `true` | frame glide, value tick, editor; kinds `frame`, `tick`, `editor` |
| `api` | `(api) => void` | — | `cells()`, `value(a)`, `text(a)`, `set({ B2: "=A1*2" })`, `select("B2:D9")`, `selection()`, `copyText()`, `focus()`, `undo()`, `redo()`, `history` |
| `class` | class | — | parts: `m-ss-bar`, `m-ss-fx`, `m-ss-v`, `m-ss-frame`, `m-ss-fill`, `m-ss-editor`, `m-ss-peer`, `m-ss-ref`, `m-ss-status` |

## Keys

Arrows, Home / End, Page Up / Down move (Ctrl / ⌘ jumps to the edge, Shift extends the range); Tab moves right;
Enter or F2 edits; typing replaces; in the editor Enter / Tab commit and move, Escape cancels, and while a formula waits
for an operand a click on a cell writes its address. Delete clears, Ctrl+B / I / U style, Ctrl+Z / Y undo and redo,
Ctrl+A selects all, Ctrl+C / X / V copy tab-separated text (pasted formulas move with the paste). Drag the small square
of the frame to fill: one value repeats, two numbers continue the series, formulas shift. A click on a column letter
or a row number selects it.

## Accessibility

The sheet is DataGrid's `grid`: one tab stop, arrows move the cursor, and each move reads the cell's address, value and
formula ("B3, 42, formula =A1*2"); a range selection reads its size. The cell editor is a labelled text box ("Editing
B3"), the formula bar is a labelled input. The selection frame, the fill handle and other people's cursors are drawn
for sight only; everything they show is also in the keys and the announcements.

## Motion

Every recalculated value ticks into place (staggered), the selection frame glides to the new range, a cell changed by
someone else flashes. Reduced motion and the global speed / pause of the motion engine apply; `motion={false}` turns
it off, a function takes over (`(el, kind) => …`).
