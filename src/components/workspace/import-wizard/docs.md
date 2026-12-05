# ImportWizard

Brings rows from a CSV, TSV or Excel `.xlsx` file, or cells pasted from a spreadsheet, into records of a schema, in
four steps:

1. **Upload** — a file (drop or choose) or pasted rows. The separator (tab, `;` or `,`) and whether the first row
   holds column names are found for you; the row and column count shows, with a note when the file is not UTF-8.
2. **Match columns** — every file column next to a field picker, already matched by name (accents, case, spaces and
   near spellings ignored: "E-Mail", "e mail" and "Email" all find `email`). A column can be skipped; a field goes to
   one column only; required fields without a column stop Next.
3. **Review** — every cell read as its field's type (numbers in Turkish or English form, dates, yes / no, picks by
   label) and validated by the schema. The rows are in a `BulkEditTable`: fix bad cells in place, jump to the next
   error, delete rows. Rows that still have errors are skipped (or, with `skipInvalid={false}`, block the import).
4. **Import** — `onImport(rows, { onProgress, skipped, source })` with a progress bar, then what was imported and what
   was skipped, and "Import another file".

The Excel reader is its own module, loaded only when an `.xlsx` file is chosen: it reads the first worksheet with the
browser's `DecompressionStream` (no library).

```tsx
import { ImportWizard } from "march/workspace";

const Contact = schema({ name: { type: "text", required: true }, email: { type: "email", required: true }, city: "text" })

<ImportWizard schema={Contact} onImport={async (rows, { onProgress }) => {
  for (let i = 0; i < rows.length; i += 50) { await api.createMany(rows.slice(i, i + 50)); onProgress(i + 50, rows.length) }
}} />
```

Helpers: `detectSeparator(text)`, `guessHeader(rows, fields)`, `matchScore(header, field)`, `autoMap(headers, fields)`,
`rowsToRecords(rows, map, schema)`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `schema` | `Schema` | | fields to match, their types and validation |
| `onImport` | `(rows, ctx) => unknown` | | the valid rows; a promise shows progress (`ctx.onProgress(done, total?)`), a throw shows the error |
| `onDone` | `(imported, skipped) => void` | | after a finished import |
| `data` | `string` · `string[][]` | | rows to start with, as if pasted (a sample, your own picker); read again when it changes |
| `accept` | `string` | `.csv,.tsv,.txt,.xlsx` | file types offered |
| `excel` | `boolean` | `true` | read `.xlsx` files |
| `paste` | `boolean` | `true` | the paste box |
| `header` | `boolean` · `"auto"` | `"auto"` | the first row holds column names |
| `maxRows` | `number` | `5000` | most data rows read |
| `match` | `(header, field) => 0…1` | `matchScore` | your own column matcher |
| `skipInvalid` | `boolean` | `true` | rows with errors are skipped; `false`: fix them first |
| `decimal`, `dateOrder` | `","` · `"."`, `"dmy"` · `"mdy"` | the locale's | how ambiguous numbers and dates are read |
| `step` / `bind:step` | `upload` · `map` · `review` · `import` | `upload` | the current step |
| `height` | `number` | `320` | height of the review table |
| `labels` | `ImportWizardLabels` | translated | every text: step names, hints, buttons, messages |
| `motion` | `slide` · `fade` · `none` · `false` · `(el, direction) => playback` | `slide` | how a step comes in |
| `class` | | | |

## Accessibility

The steps are `Steps` (done steps are buttons that go back). Each step opens with its title as a heading; after Next
or Back the focus moves to it, so a screen reader says where the person is. Every column's field picker is named
"Field for <column>"; skipped columns are said by their picker's empty choice. The review grid is BulkEditTable (a
grid with the full keyboard model, errors read with each cell). Messages (missing fields, errors, the result) are
alerts; the import progress is a progress bar with its value. With reduced motion or `motion={false}` the steps change
without movement.

## Composed of

Steps, FileUpload, Textarea, Toggle, Select, BulkEditTable (review and fix), Alert, Progress, Button; parsing from
BulkEditTable's `parseTable` / `coerceCell`.
