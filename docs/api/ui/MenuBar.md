`MenuBar` is the row of menus along the top of a desktop-style application: File, Edit, Image, View, Help. Each menu
opens a panel of entries, and an entry can open a submenu (Image › Adjustments › Levels…), as deep as you need. You
describe the menus as data (`menus`); MenuBar draws the bar, the panels, every entry and the whole keyboard and
screen-reader behaviour of an ARIA menu bar. The panels are Menu's own panel, so an entry looks and behaves exactly
like a `Menu` entry: label, icon, shortcut, check mark, disabled, hidden, danger, or an `action()` object.

## When to use

- An editor or tool with many commands grouped by topic (a photo editor, a code editor, a spreadsheet): **MenuBar**.
- One button with a short list of commands: **Menu**.
- Commands for the thing under the pointer: **ContextMenu**.
- Navigation between pages of a site: **NavMenu** or a top bar of links; a menu bar is for commands, not for pages.
- Finding any command by typing: add a command palette next to the bar; both can read the same command list.

## How it works

MenuBar keeps one signal: the index of the open menu (or none).

- **The bar** is a `role="menubar"` row of `Button`s, one per visible menu (`hidden` menus are left out). Only one of
  them is in the Tab order (roving focus); ← and → move between them, mirrored in right-to-left pages.
- **Opening:** a click, ↓, Enter or Space opens a menu on its first entry, ↑ on its last. While one menu is open,
  moving the pointer over another bar button switches to it, as desktop menu bars do.
- **The panel** is Menu's floating panel, placed under its bar button (flipping when there is no room). Its entries
  are computed each time it draws: `items` is read, and entries hidden by `hidden`, a missing `can` permission or an
  action's `visible(...args)` are left out.
- **Submenus:** an entry with `items` is a submenu entry (a `ListRow` with a chevron). Hovering it for `hoverDelay`
  ms, pressing → or Enter opens its panel beside it; ← or Escape closes it again and returns focus to the entry.
- **Choosing** an entry closes every panel, returns focus to the bar and then runs `onSelect(...args)` or the
  action. **Escape** closes one level at a time; a press outside closes everything.
- **Mnemonics:** with `mnemonics` on, Alt + the first letter of a menu's label opens that menu.

## Props

- `menus` — required. The menus, start to end, as a list or an accessor: `{ label, items, id?, hidden? }`. `items` is
  a list (or accessor) of Menu entries (`{ label, onSelect, icon, shortcut, checked, radio, disabled, hidden, danger,
  can, sub }`, an `action()`, or `"-"` for a separator) and submenus `{ label, items, icon?, disabled?, hidden? }`.
  Labels and flags may be accessors, so a menu can follow your state.
- `args` — arguments passed to every `onSelect`, to actions and to their checks (a list or an accessor).
- `label` — accessible name of the bar (default "Menu bar").
- `mnemonics` — Alt + first letter opens a menu (default `true`).
- `hoverDelay` — milliseconds before a hovered submenu opens (default `120`).
- `motion` — how panels appear: `"scale"` (default), `"fade"`, `"rise"` or `"none"`; reduced motion is respected.
- `size` — the bar's buttons, `"sm"` (default) or `"md"`.
- `class` — classes on the root `.m-menubar`; the parts are `.m-menubar-item`, `.m-menubar-panel`, `.m-menubar-sub`.

## Example

```tsx
import { MenuBar, action } from "march/ui";

let $rulers = true;
let $zoom = 1;
const exportAs = action("Export…", (format: string) => saveAs(format), { key: "mod+shift+e" });

<MenuBar label="Editor menu" menus={[
  { label: "File", items: [
    { label: "New…", shortcut: "mod+n", onSelect: () => newDocument() },
    { label: "Open…", shortcut: "mod+o", onSelect: () => openFile() },
    "-",
    // a submenu: an entry with its own items
    { label: "Export", items: [
      { label: "PNG", onSelect: () => exportAs.run("png") },
      { label: "JPEG", onSelect: () => exportAs.run("jpeg") },
    ] },
  ] },
  { label: "View", items: [
    // checked entries follow your signal; flip it in onSelect
    { label: "Rulers", checked: () => $rulers, onSelect: () => { $rulers = !$rulers; } },
    { label: "Zoom In", shortcut: "mod+=", onSelect: () => { $zoom *= 2; } },
    { label: "Actual Size", shortcut: "mod+1", disabled: () => $zoom === 1, onSelect: () => { $zoom = 1; } },
  ] },
]} />
```

The shortcuts are only shown: bind the keys themselves with a shortcut manager or a `keydown` handler.

## Accessibility and keyboard

The bar has `role="menubar"` and is named by `label`; its buttons are `menuitem`s with `aria-haspopup`,
`aria-expanded` and `aria-controls`. Inside a panel ↑ ↓ Home End move between enabled entries, Enter or Space
activates, → opens a submenu and ← closes it, and ← → on a top-level panel move to the neighbouring menu. Checked
entries are `menuitemcheckbox` / `menuitemradio` with `aria-checked`; separators are `role="separator"`.

## Common mistakes

- Expecting the shortcut text to bind the key: `shortcut` is a label; register the key yourself.
- Putting a single menu in a MenuBar: one menu is a `Menu` button.
- Flipping `checked` inside MenuBar: it only reflects your accessor; change your signal in `onSelect`.
- Very deep submenus: two levels are easy to use, more get tiring with a pointer; prefer a dialog for long settings.
