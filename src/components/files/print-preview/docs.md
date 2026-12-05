# PrintPreview

Your content laid out on paper before it is printed: an invoice, a ticket, a report, a recipe card. The content is
drawn once at the paper's printable width; its height is cut into pages, and every sheet shows its slice with your
header and footer in the margins. Paper, orientation and margins change the sheets at once, and Print prints exactly
what the preview shows, one sheet per page.

```tsx
import { PrintPreview } from "march/files";

<PrintPreview paper="a4" title="Invoice 2026-042"
  header={(page, pages) => <span>HADİ Bilişim · Invoice 2026-042</span>}
  footer={(page, pages) => `${page} / ${pages}`}>
  <Invoice data={invoice} />
</PrintPreview>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `children` | node | | what is printed |
| `paper` | `"a4"` · `"a5"` · `"letter"` · `"legal"` | `"a4"` | `bind:paper` |
| `orientation` | `"portrait"` · `"landscape"` | `"portrait"` | `bind:orientation` |
| `margins` | `"none"` · `"narrow"` · `"normal"` · `"wide"` | `"normal"` | 0, 12.7, 20, 30 mm; `bind:margins` |
| `header` | `(page, pages) => node` | | in the top margin of every page |
| `footer` | `(page, pages) => node` · `false` | `"1 / 3"` | in the bottom margin |
| `title` | `string` | | the document title while printing (the file name "Save as PDF" suggests) |
| `controls` | `boolean` | `true` | the bar with paper, orientation, margins, the page count and Print |
| `onPrint` | `() => boolean \| void` | | before printing; `false` stops it |
| `onAfterPrint` | `() => void` | | after the print dialog closed |
| `labels` | `{ print, paper, orientation, portrait, landscape, margins, none, narrow, normal, wide, pages, page }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | sheets slide in one after another |

`sheetSize(paper, orientation, margins)` gives a sheet in CSS pixels; `PAPER` and `PRINT_MARGINS` are the sizes in mm.

Pages are cut by height: a line can be split between two sheets. Keep blocks that must stay whole shorter than a page,
or give them `break-inside: avoid` for the browser's own print. Sheets are white with black ink in every theme (paper is
paper); `--m-pp-paper` and `--m-pp-ink` change that.

## Accessibility

The bar's controls are Segmented groups with names, the page count is read out when it changes, and every sheet is a
group named "Page 2 of 3". The content is in the page once (the copies on the sheets are its picture). While printing,
only the sheets are printed; the page comes back as it was, with its title.

## Composed of

Segmented (paper, orientation, margins), Button (Print); the motion engine for the sheets' entrance.
