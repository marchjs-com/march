# FileExplorer

Folders and files the way a desktop file manager shows them: tiles (`view="grid"`) or rows with size and date
(`view="list"`), a breadcrumb path back up, and the open folder's items with folders first. The data stays yours: a
flat list of `{ id, name, folder, parent, size, modified, type, thumb }`, and every change (rename, move, delete,
upload) is a hook that changes your list.

```tsx
import { FileExplorer, type FileItem } from "march/files";

let $files: FileItem[] = [
  { id: "docs", name: "Documents", folder: true },
  { id: "cv", name: "cv.pdf", parent: "docs", size: 182_000, modified: "2026-11-02" },
  { id: "beach", name: "beach.jpg", size: 2_400_000, thumb: "/media/beach.jpg" },
];
let $folder: string | null = null;

<FileExplorer items={$files} bind:folder={$folder} onOpen={(f) => preview(f)}
  onRename={(f, name) => { $files = $files.map((x) => (x.id === f.id ? { ...x, name } : x)) }}
  onMove={(ids, to) => { $files = $files.map((x) => (ids.includes(x.id) ? { ...x, parent: to } : x)) }}
  onFiles={(files, to) => upload(files, to)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `FileItem[]` | | every file and folder, flat, with `parent` ids |
| `folder` | `string \| null` | `null` (root) | the open folder; `bind:folder` |
| `view` | `"grid"` · `"list"` | `"grid"` | tiles or rows; `bind:view` |
| `selected` | `string[]` | `[]` | selected ids; `bind:selected` |
| `sort` | `"name"` · `"size"` · `"modified"` · `"kind"` | `"name"` | folders always first; names compared in the page's language, numbers by value (file2 before file10) |
| `onOpen` | `(item) => void` | | a file opened (double click, Enter); folders open in place |
| `onRename` | `(item, name) => void \| Promise` | | turns renaming on: F2, double click on the name, a slow second click; a rejected promise keeps the editor open |
| `onMove` | `(ids, folder) => void` | | turns dragging on: drag one item or the selection onto a folder or a crumb |
| `onDelete` | `(ids) => void` | | the Delete key on the selection |
| `onFiles` | `(files, folder) => void` | | files dropped from the system (or pasted) into the open folder |
| `toolbar` | `boolean` | `true` | the path bar and the view switch |
| `empty` | node | "This folder is empty" | shown in an empty folder |
| `labels` | `{ root, empty, grid, list, name, size, modified, label, count, drop }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | items pop in, leave and glide to their new place (motion engine) |
| `class` | | | |

`sortFiles(items, by, lang)` sorts a list the same way (folders first).

## Keyboard

Arrows move (up / down by row in the grid, measured from its width; left / right mirror in RTL), Home / End,
Shift + arrows extend the selection, Space toggles, Ctrl / ⌘ + A selects all, Enter opens, Backspace or Alt + ↑ goes
up a folder (focus lands on the folder you came from), F2 renames, Delete deletes, Escape clears the selection.

## Accessibility

The items are a `listbox` with `aria-multiselectable`, each an `option` with `aria-selected`, one tab stop (roving
tabindex). Renaming is InlineEdit (a labelled text field: Enter saves, Escape cancels, focus returns to the item).
Dragging is never the only way: every move can be made by your own commands (cut / paste, a "Move to" menu) through
`onMove`. The item count and the selection are read out politely below the list. Motion honours reduced motion.

## Composed of

Breadcrumbs (the path), Segmented (grid / list), InlineEdit (rename), Picture (thumbnails), Empty (an empty folder);
the drag behavior with its ghost, the dropzone behavior, list-nav's moveCursor and animateList (motion engine).
