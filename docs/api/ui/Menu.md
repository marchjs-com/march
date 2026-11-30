`Menu` is a button that opens a floating list of choices: the "⋯" at the end of a table row, an "Actions" button above a
document, a "Sort by" picker. You describe the entries as data (`items`), and Menu draws the trigger, the panel, every
entry and all of the keyboard and screen-reader behaviour of an ARIA menu. An entry can be a plain object with a label
and a handler, a link, an on / off choice with a check mark, a separator, or an `action()` object, in which case the
action's permission check, confirmation, busy state and toasts come along.

## When to use

- A list of commands or links behind one button: **Menu**.
- Any other floating content behind a button (a filter form, a colour picker, a short explanation): **Dropdown**.
- A menu opened by right-click or long press on an area: **ContextMenu** (it shares Menu's panel).
- Picking a value for a form field: **Select** / **Combobox**; a menu is for actions, not for form values.
- Two or three always-visible actions: plain **Button**s or a **ButtonGroup**; hiding them in a menu costs a click.

## How it works

Menu returns two nodes: the trigger and the panel region. The trigger is a `Button` (or an `IconButton` when you pass
only `icon`), with `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` pointing at the panel. Menu keeps one
signal, "open".

- **Opening:** a click opens the panel and moves focus to the first entry; ↓ on the trigger opens on the first entry,
  ↑ on the last one. Clicking the trigger again closes it.
- **The panel** is a `Popover` panel with `role="menu"`, placed by the trigger (`placement`, default `bottom-start`;
  it flips when there is no room) in the floating layer. It exists only while open: closing removes its entries from
  the page.
- **Entries** are computed every time the panel draws: `items` (a list or an accessor) is read, and every entry for
  which `itemVisible(entry, args)` is false is left out: a `hidden` entry, an entry whose `can` permission the user
  lacks, or an action whose `visible(...args)` is false. Separators stay.
- **Choosing** a button entry closes the menu, puts focus back on the trigger and then calls `onSelect(...args)`. An
  action entry calls `action.run(...args)`; its errors are already shown as a toast, so Menu ignores them. A link
  entry (`href`) navigates (through the router when there is one) and closes the menu right after the click.
- **Dismissing:** Escape closes and returns focus to the trigger; Tab closes and lets focus move on; a press outside
  closes.

Each entry is drawn as a `ListRow` (`role="menuitem"`), with the icon at the start, the label, an optional `sub` line,
and at the end a check mark (for `checked`) and the shortcut in `Kbd` style.

## Props

- `items` — required. The entries, a list or an accessor returning one. Each entry is one of:
  - `{ label, onSelect?, icon?, href?, danger?, disabled?, hidden?, can?, shortcut?, checked?, radio?, current?, sub? }`.
    `label`, `disabled`, `hidden`, `checked`, `current` and `sub` may be accessors. `disabled` applies to button entries.
    `checked` (even `false`) makes a `menuitemcheckbox`, or a `menuitemradio` with `radio: true`. `current` tints the
    entry of where the user is now. `shortcut` is only displayed (`"mod+e"` shows as Ctrl+E or ⌘E).
  - an `action()` object: label, icon, danger, shortcut (`key`), disabled and visibility come from it.
  - `"-"` or `{ separator: true }`: a divider.
- `args` — arguments passed to every `onSelect`, to actions and to their `visible` / `disabled` checks (a list or an
  accessor). Typical: `args={[row]}`.
- `label` — trigger text and accessible name of both the trigger and the panel.
- `icon` — draws an icon-only trigger (the `label` becomes its name).
- `trigger` — your own trigger content (a node, or a string used as text).
- `variant` / `size` — the trigger's Button look and size (default `secondary`, `md`).
- `disabled` — the trigger cannot be pressed (boolean or accessor).
- `placement` — side of the panel, e.g. `"bottom-end"` for a menu at the right edge. Default `"bottom-start"`.
- `class` — classes on the trigger; `panelClass` — a class on the panel.

## Example

```tsx
import { Menu, action } from "march/ui";
import { more, edit, copy, trash } from "march/icons";

type File = { id: string; name: string; locked: boolean };

const remove = action("Delete", (f: File) => api.remove(f.id), { danger: true, icon: trash, confirm: true, can: "files.delete" });

function FileRow(props: { file: File; rename: (f: File) => void; duplicate: (f: File) => void }) {
  let $sort = "name";
  return <tr>
    <td>{props.file.name}</td>
    <td>
      {/* icon-only trigger; args are passed to every handler and to the action */}
      <Menu icon={more} label={`Actions for ${props.file.name}`} placement="bottom-end" args={[props.file]} items={[
        { label: "Rename", icon: edit, shortcut: "F2", onSelect: props.rename, disabled: () => props.file.locked },
        { label: "Duplicate", icon: copy, onSelect: props.duplicate },
        "-",
        remove, // hidden without the permission, asks before running
      ]} />
      {/* on / off choices: radio items with a check mark */}
      <Menu label="Sort" variant="ghost" size="sm" items={["name", "date", "size"].map((k) => (
        { label: k, radio: true, checked: () => $sort === k, onSelect: () => { $sort = k; } }))} />
    </td>
  </tr>;
}
```

## Accessibility and keyboard

The trigger announces that it opens a menu and whether it is open. Inside the panel, ↑ ↓ move between enabled entries
(wrapping at the ends), Home and End jump to the first and last, Enter or Space activates, Escape closes and returns
focus to the trigger, Tab closes and continues. Disabled entries are skipped. Checked entries carry `aria-checked`;
the tick itself is decorative. Separators are `role="separator"`. The panel is named by `label`.

## Common mistakes

- Expecting a `checked` entry to flip itself: change your signal in `onSelect`; Menu only reflects `checked`.
- Giving only `icon` without `label`: the trigger then has no accessible name.
- Putting form fields or long content in a Menu: use `Dropdown`; a menu panel only moves between menu items.
- Expecting `disabled` on an `href` entry to block it: link entries ignore it; leave the entry out (`hidden`) instead.
- Catching errors of an action entry around the Menu: they are shown as a toast by the action and not rethrown.
