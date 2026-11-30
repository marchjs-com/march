# UiDesigner

A drag-and-drop page designer for a `.tsx` file. The canvas is the real page, drawn by its own code (an iframe of the
app built with source marks, `data-m-src="file:line:col"`), so what you design is exactly what runs. The palette lists
every component (Turkish name with the March name under it, by category, search, favorites, page sections); drag one
onto the page or press Enter to add it next to the selection. The layers show the file's element tree; the inspector
edits the selected element's props from the same props tables as the API reference and the Options panels.

Every action is a clean edit of the file's text (march/designer/core): an attribute replaced in place, a new element
indented like its neighbours, the import added. Comments, formatting and hand-written code around it stay byte for
byte, so the developer can switch to the code at any moment and keep writing by hand: the design follows the text.

```tsx
import { UiDesigner, createDesigner, propsFromTable } from "march/designer";

const d = createDesigner({
  file: { path: "src/main.tsx", text: () => $code, set: (t) => ($code = t) },
  palette: [{ name: "Button", title: "Düğme", category: "actions", from: "march/ui", code: "<Button>Kaydet</Button>" }],
  props: (name) => propsFromTable(tables[name] ?? []),
});
<UiDesigner designer={d} content={previewIframe} categories={{ layout: "Yerleşim", actions: "Eylemler" }} />
```

The parts work on their own with the same designer, for an IDE that puts them in its own panels:
`<DesignPalette designer={d} />`, `<DesignLayers designer={d} />`, `<DesignCanvas designer={d} content={iframe} />`,
`<DesignInspector designer={d} />`.

Without a bundler (a page builder inside any app), `DesignPreview` draws the file from its JSX tree with the
components you hand it and their literal props, each element carrying its source mark, so it is a canvas `content`
as is (no eval: CSP-safe; what the file computes shows as a `{…}` chip):

```tsx
import * as ui from "march/ui";
<UiDesigner designer={d} content={<DesignPreview designer={d} components={ui} />} />
```

### Design mode as a plugin

`designModePlugin` adds "Tasarım modu" to any AppUI layout (like `codeEditorPlugin`): a panel with the whole designer
(palette and layers, the compiled page as the canvas, Özellikler), a command (Ctrl+Shift+D) and a `design` service
(`open`, `close`, `toggle`, `active`, `designer`). Entering saves the dock's arrangement; leaving (the "Tasarımdan çık" button, the toggle, Escape with nothing selected) puts it back exactly. The host names the designed file, gives the element holding its running page and
rebuilds after an edit:

```tsx
designModePlugin({ file: () => activeFile(), page: () => designFrameBox, palette, props,
  onEdit: () => build({ typed: true }), dock: () => dockApi,
  reveal: (path, line) => openFile(path, { line }) })
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `designer` | `Designer` | — | from `createDesigner`; or give `file`, `palette`, `props` |
| `file` | `{ path, text, set? }` | — | the .tsx file; without `set` it is read-only |
| `palette` | `PaletteItem[]` | — | components and sections to drop |
| `props` | `(name) => PropInfo[]` | — | a component's props for the inspector (may return a promise) |
| `content` | node | — | the page built with source marks (an iframe or an element) |
| `categories` | `{ [id]: title }` | — | palette category titles, in order |
| `devices` | `DesignDevice[]` / `false` | desktop, tablet, phone | device widths of the canvas |
| `side` | boolean | `true` | the palette and layers on the left |
| `inspector` | boolean | `true` | the inspector on the right |
| `motion` | boolean | `true` | the dragged palette card tilts and flies back |
| `labels` | `{ components, layers }` | — | own texts of the side tabs |
| `class` | class value | — | on the root (`.m-uid`; parts: `.m-dz` canvas, `.m-dzp` palette, `.m-dzl` layers, `.m-dzi` inspector) |

DesignCanvas also takes `file` (the name in the source marks), `settle`, `toolbar`, `actions` (the quick actions over the
selection), `outlines` (every element faintly outlined), `interact` (the page gets the pointer) and `labels`.
DesignPalette takes `tabs`, `search`, `renderCard`, `motion`, `labels`; DesignLayers `all`, `draggable`, `renderRow`,
`labels`; DesignInspector `htmlProps`, `search`, `onApi`, `labels`.

### Everything on the page

A text a component draws from data has no element of its own in the file: a nav link from `links={LINKS}`, a footer
link, a pricing feature row, a card of `items={[...]}`, an entry of `src/data/*.ts`. Clicking it selects that item (the
string literal it comes from, found by its text in the designed file and in `dataFiles`); a double click (or F2)
retypes it in place; its toolbar, the right-click menu and the inspector add an item before / after ("Yeni öğe"),
duplicate, move up / down and delete it, each a clean edit of the array in its own file. A lone string (a `title`
prop) can be retyped. Right-click on an element offers edit text, select parent, duplicate, move, wrap in a stack /
card, remove the wrapper, copy / paste, show in code and delete. Undo and redo cover every file the designer changed.

## Keyboard

On the canvas and in the layers: Delete removes (an element disappears at once, the page rebuilds after), Ctrl+D duplicates, Ctrl+C / X / V copy, cut and paste, Ctrl+Z and
Ctrl+Shift+Z (Ctrl+Y) undo and redo, Escape selects the parent, Enter the first child, ↑ ↓ the siblings, Alt+↑ ↓ move
the element among its siblings; in the layers ← → fold and unfold. A selected data item: Enter / F2 edits its text,
Insert (or Ctrl+Enter) adds a new item after it, Ctrl+D duplicates, Alt+↑ ↓ moves, Delete removes, Escape selects its
component. A palette card is a button: Enter adds it.

## Accessibility

The canvas is an `application` region named with its keys; the layers are a `tree` (multi-select, levels, expanded
state); every palette card is a button named "Turkish name (MarchName). Summary" and described by a hint. The
outlines are decorative; the selection is announced by the layers and the inspector's heading.

## Motion

The outlines never animate: they sit on their element every frame, also while the page scrolls (they follow every
scroll, resize and change of the page). A dragged palette card tilts, melts into the page or flies back on the motion
engine (`motion={false}` turns that off; reduced motion is honoured).

While designed, the page is settled (`settle`, default true): CSS transitions and animations end at once and
reveal-on-scroll content is shown, so every element is in its final state and stays put; the host also sets the
page's motion engine to reduced motion (MarchIDE does), which settles counters, tilts and other scripted effects.
After an edit the selection stays selected and, once the page shows the edit, in view.
