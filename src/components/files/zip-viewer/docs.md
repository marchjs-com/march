# ZipViewer

What is inside a .zip, read in the browser and never unpacked anywhere. The archive's central directory lists every
entry; folders (also the ones only a path implies) become a FileExplorer list with a path back up, and a summary
says how many files there are, how big they are unpacked and how much smaller the archive is. Opening a file inflates
only that entry (the browser's `DecompressionStream`, no library) and shows it in a FilePreview with its own download.

```tsx
import { ZipViewer } from "march/files";

<ZipViewer src={$file} name={$file?.name} />            // a File / Blob, an ArrayBuffer or bytes
<ZipViewer src={bytes} preview={false} view="grid" />    // a listing only
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | `Uint8Array` · `ArrayBuffer` · `Blob` | | the archive |
| `name` | `string` | "Archive" | shown at the top and as the path's root |
| `preview` | `boolean` | `true` | open files in a FilePreview; `false`: a list only |
| `view` | `"list"` · `"grid"` | `"list"` | FileExplorer's view |
| `labels` | `{ summary, back, failed, loading }` | translated | every text |
| `class` | | | |

The reader is exported too: `zipEntries(bytes)` (name, dir, size, packed, method, modified, offset) and
`zipEntryBytes(bytes, entry)`; `zipItems(entries)` turns entries into FileExplorer items. Stored and deflate entries are
read (what zip tools write); encrypted entries and zip64 archives are not.

## Accessibility

The listing is FileExplorer's listbox (arrows, Enter opens, Backspace goes up). The summary is read out politely when
an archive opens. "Back to the archive" returns from a preview; a damaged file or one that is not a zip says so in words.

## Composed of

FileExplorer (the listing), FilePreview (an opened entry), Button (back), Spinner (reading), Empty (not a zip).
