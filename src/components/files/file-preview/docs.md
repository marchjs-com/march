# FilePreview

A look inside any file without leaving the page. The kind comes from the name and the type, and each kind is drawn
the right way:

| Kind | View |
|---|---|
| image, video, audio | Media (fits the box; controls for video and sound) |
| text, code (.ts, .css, .md, .py …) | CodeView with colours and line numbers |
| JSON | JsonView (a tree, two levels open); invalid JSON falls back to text |
| CSV, TSV | a table of the first `rows` rows (quotes and line breaks in cells understood) |
| .zip (and other zip-based files) | ZipViewer, loaded only when an archive is opened |
| font (.woff2, .ttf, .otf) | type samples at four sizes (FontFace, removed again when the preview goes) |
| PDF | a card with Open (a new tab: no frame is needed, so no CSP change) |
| anything else | the first 512 bytes in hex |

```tsx
import { FilePreview } from "march/files";

<FilePreview file={$picked} />                                   // a File from an <input type=file> or a drop
<FilePreview file={{ name: "notes.md", text: "# Hello" }} />
<FilePreview file={{ name: "report.pdf", url: "/files/report.pdf", size: 182_000 }} />
<FilePreview file={$f} previewers={[{ match: (f) => f.name.endsWith(".gpx"), render: (f, ctx) => <RouteMap gpx={ctx.text()} /> }]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `file` | `File` · `Blob` · `{ name, type?, url?, size?, text?, bytes? }` | | the file; `null` shows "No file" |
| `previewers` | `{ match(file, kind), render(file, ctx) }[]` | | own views, tried first; `ctx`: `kind`, `name`, `url()`, `bytes()`, `text()` |
| `header` | `boolean` | `true` | name, size, type and Download above the view |
| `download` | `boolean` | `true` | the Download button |
| `onDownload` | `(file) => void` | | called instead of saving (a tracked download, a signed address) |
| `maxText` | `number` | 256 KB | text bytes shown at most (a note says it was cut) |
| `rows` | `number` | `100` | CSV / TSV rows shown |
| `labels` | `{ download, open, loading, failed, empty, cut, more, binary, sample }` | translated | every text |
| `class` | | | |

Also exported: `fileKind`, `kindIcon`, `codeLang`, `extOf` (the kind of a name / type, its glyph, its CodeView language),
`sourceBytes(file)` and `splitCsv(text, sep?, limit?)`.

Addresses (`url`) are read with the page's own rights: a cross-origin file needs CORS and your CSP's `connect-src`;
pictures and media need `img-src` / `media-src` for `blob:` when the file is a local File.

## Accessibility

The head names the file and its size; the view is the real thing (an `img` with the file name as its text, a `video`
with controls, a CodeView region, a JSON tree, a table with `role="table"` and column headers). While a file is read
the view says so (`aria-busy`, a labelled Spinner); a file that cannot be read says so in words.

## Composed of

Media, CodeView, JsonView, Button (Download, Open), Spinner, Empty; ZipViewer for archives (a lazy part).
