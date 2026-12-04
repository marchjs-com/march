# MediaLibrary

The one media library every editor shares: images, videos and sounds from a `MediaLibrary` (march/media-lib) in a
virtual grid, a list or a masonry wall. Folders in a tree (drag media onto a folder to move them), tag chips, live
search, sort, a details pane that plays the media and edits its name and tags, a duplicates finder ("keep best, remove
others"), import by drop, paste or button with progress per file, and delete with Undo. `openMediaPicker(library, opts)`
shows it in a dialog; `library.pick()` loads it from here.

```tsx
import { MediaLibrary, openMediaPicker } from "march/library";
import { createMediaLibrary } from "march/media-lib";
const lib = createMediaLibrary({ store: "memory" });
<MediaLibrary library={lib} select="multiple" bind:value={$ids} onOpen={(a) => edit(a)} />
const [photo] = await openMediaPicker(lib, { kind: "image" });
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `library` | `MediaLibrary` | `mediaLibrary()` | the app's shared IndexedDB library by default |
| `kind` | `"image"`, `"video"`, `"audio"` or a list | all | only these kinds; a list keeps the kind switch to them |
| `view` | `"grid"`, `"list"`, `"masonry"` | `"grid"` | grid and list are virtual (thousands of items); masonry keeps each picture's shape |
| `size` | `"sm"`, `"md"`, `"lg"` or px | `"md"` | tile width; the columns follow the room |
| `select` | `"none"`, `"single"`, `"multiple"` | `"multiple"` | |
| `value` / `bind:value` | `string[]` | `[]` | selected ids |
| `onOpen` | `(asset) => void` | a preview dialog | Enter or double click |
| `onPick` | `(assets) => void` | — | the selected assets, on every selection change |
| `onImport` | `(assets) => void` | — | what an import added |
| `folders` | boolean or a path | `true` | the folder tree; a path opens that folder |
| `tags` | boolean or a list | `true` | the tag chips; a list starts filtered by them |
| `search` | boolean or text | `true` | the search box; a text starts searching |
| `sort` | `"name"`, `"date"`, `"size"`, `"duration"`, `"kind"` or `false` | `"date"` | `false` hides the sort menu |
| `order` | `"asc"`, `"desc"` | desc for date / size / duration | |
| `duplicates` | boolean | `true` | the duplicates button and panel |
| `details` | boolean | `true` | the details pane |
| `import` | boolean | `true` | drop, paste and the Import button |
| `accept` | string | `"image/*,video/*,audio/*"` | as `<input accept>` |
| `actions` | `true`, `false` or a list of ids / `{ id, label, icon, danger, when, run(assets, library) }` | all | `star`, `rename`, `tag`, `move`, `download`, `delete`; an object with a built-in id replaces it (keys and the tile star then run yours) |
| `empty` | node, text, `() => node` or `false` | an Empty with Import | an empty library |
| `labels` | `MediaLibraryLabels` | built-in texts | every text, including `count(items, selected)`, `deleted(n)`, `moved(n, folder)`, `remixOf(from)` |
| `motion` | `false`, `"none"` or `{ enter, move, select, drop, remove }` | on | each animation: a function `(el, { index, dx, dy, on }) => Playback` replaces it, `false` turns it off; reduced motion is respected |
| `class` | class | — | |

`openMediaPicker(library, { kind, multiple, title })` → `Promise<MediaAsset[]>` (`[]` when closed): Cancel / Choose (n);
a double click or Enter chooses that item at once.

## Accessibility

The grid is a `role="grid"` of rows and cells (list and masonry: a `listbox` of options) with `aria-selected` and
`aria-multiselectable`; one tile is in the Tab order (roving focus). Arrows, Home / End (Ctrl: first / last),
Page Up / Down move; Shift with an arrow or Space selects a range; Space selects, Enter opens, Ctrl/⌘+A selects all,
Delete deletes (Undo in the toast), F2 renames in place, Escape clears the selection. Each tile is named "name, kind,
size, duration"; a polite live region says "12 items, 3 selected". Drop and paste are never the only way: the Import
button opens the file chooser. Motion follows `prefers-reduced-motion` and `motion={false}`.

## Composed of

Toolbar (top bar, folder tools, selection bar), SearchBox, Segmented (kind and view), Menu (sort, move to folder),
Button, IconButton, TreeView (folders, drag and drop), Chip (tags), VirtualList (grid and list), Badge (duration,
counts), Media (preview in the details pane), TextInput (rename, tags), Empty, Progress (import), Spinner (loading),
OverflowText (names), Dialog (picker, prompts, preview) and Toast (Undo); behaviors dropzone, drag (media → folder) and
list-nav.
