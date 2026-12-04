# MediaBins

The project panel of a professional editor. On the left a bins tree (folders, with smart collections under their own
heading); on the right the open bin's path, a toolbar (search that forgives one typo, grid / list, new bin, new smart
collection, label) and its items as thumbnail cards or virtual list rows. Below them an info strip shows the selected
item's metadata, edited in place. Items drag onto a bin to move there, and carry `application/x-march-clip` so a
timeline can take them; files dropped from the OS go to `onImport`. The state is plain JSON (`BinState` of
`march/video/pro/bins`), kept by the app (for an editor: `project.ext.bins`).

```tsx
import { MediaBins } from "march/components/video/media-bins";
import { binsOf, withBins } from "march/video/pro/bins";

<MediaBins value={binsOf(project)} onChange={(s) => setProject(withBins(project, s))}
  media={project.media} bind:bin={$open} bind:view={$view} onOpen={(item, media) => loadSource(item, media)}
  onImport={(files, bin) => importInto(bin, files)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `BinState` | empty project bin | bins, items (media, sequences, subclips), smart collections |
| `media` | `MediaRef[]` | — | names, durations, kinds, `meta.thumb` of the project's media |
| `fps` | number | the media's, else 25 | timecodes |
| `bin` / `bind:bin` | id | `"root"` | the open bin or smart collection |
| `view` / `bind:view` | `"grid" \| "list"` | `"grid"` | cards or rows |
| `selected` / `bind:selected` | ids | `[]` | selected items |
| `tree`, `smart`, `breadcrumb`, `labelMenu`, `info`, `rating`, `scrub`, `smartEditor` | boolean | `true` | parts |
| `toolbar` | boolean / parts | `true` | `true`, `false`, or the parts to keep (`"search"`, `"view"`, `"newBin"`, `"newSmart"`, `"label"`) |
| `fields` | string[] | name, kind, label, tags, rating, duration, meta.camera… | what smart-collection rules can test |
| `treeHeight` | px | `320` | height of the tree |
| `motion` | `false` / object | on | each named animation `false` or `(el, opts) => …` |
| `readonly`, `disabled` | boolean | | readonly: browse and select only |
| `labels` | object | — | every text, e.g. `panel`, `search`, `newBin`, `empty`, `noMatch(q)`, `selectedCount(n)` |

Events: `onOpen(item, media)` (Enter or double-click: load into the source monitor), `onRemove(ids, bin)`,
`onImport(files, bin)`, `onMove(ids, bin)`, `onChange(state)`.

```tsx
<MediaBins value={state} media={media} tree={false} toolbar={["search"]} info={false} rating={false} motion={false}
  labels={{ search: "Find a shot", empty: "Nothing here yet" }} />
```

## Keyboard

Tree: arrows move, Enter opens, F2 renames a bin, Delete removes it (its items go to the parent). Items: arrows move
(roving focus), Enter opens in the source monitor, F2 renames, Space adds to the selection, Delete removes,
the context-menu key (or Shift+F10) opens the label menu.

## Accessibility

The tree is TreeView's `tree`; the items are a multi-select `listbox` of options with `aria-selected`; label colours
have names (`labels.colorName`) so a colour is never the only cue; ratings are images with a text ("3 stars"). Every
drag has a keyboard path: items move between bins through the tree's drop or by cut-and-paste in the app (`onMove`).

## Composed of

TreeView, Toolbar, SearchBox, Segmented, IconButton, Button, Menu, Swatch, Badge, OverflowText, VirtualList, TextInput,
ChoicePicker, Empty, Dialog; `draggable` + `dragGhost`, `rovingFocus` and `dropzone` behaviors; `march/video/pro/bins`
for every change of the state.
