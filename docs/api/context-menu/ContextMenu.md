`ContextMenu` replaces the browser's right-click menu inside an area of your page with your own menu: Rename / Duplicate
/ Delete on a file list, Copy / Paste on a canvas, Open in new tab on a table row. It opens at the pointer on a right
click (or a long press where the browser turns that into `contextmenu`) and at the focused element with Shift+F10 or
the Menu key, so it also works without a mouse. The entries are the same `MenuItem`s as `Menu` uses, and you build
them for each opening from the element that was clicked, so one ContextMenu can serve a whole list.

## When to use

- Actions on the thing under the pointer, in an app where people expect a right click (file managers, editors,
  boards, tables): **ContextMenu**.
- The same actions must also be reachable without knowing about the right click: add a visible **Menu** ("⋯" button)
  on the row too. A context menu is a shortcut, not the only way.
- A menu under a button: **Menu**. A panel of controls: **Popover**.

## How it works

ContextMenu renders a host `<div class="m-ctxmenu">` with `display: contents` (it adds no box, so it does not change
your layout) around the children, plus a zero-size fixed point element that the menu is placed against. On a
`contextmenu` event inside the host it calls `when(target)`; if that returns `false` nothing happens and the browser's
own menu opens. Otherwise it prevents the browser menu, moves the point to the pointer (correcting for a transformed
parent or an `<OverlayScope>`), remembers the focused element and opens. Shift+F10 or the Menu key on an element
inside the host opens it near that element's top-left corner; when `when` returns `false` for that element, the key is
left to the browser (nothing is prevented).

`items(target, point)` is called once per opening with the element that was right-clicked (the innermost one: use
`target.closest(...)` to find your row) and the pointer's `{ x, y }`; the entries that are hidden (`hidden`, a failing
`can`, or an action that is not `visible`) are left out. The panel is `menuPanel()` from Menu: a `PopoverPanel` with
`role="menu"` in the menu layer. Choosing an entry, Escape or Tab closes it; a press outside closes it too. Escape and a
choice return focus to the element that was focused before.

## Props

- `items` — `(target, point) => MenuItem[]`. Required. Each entry is a `MenuItemSpec` (`label`, `onSelect`, `icon`,
  `shortcut`, `danger`, `disabled`, `hidden`, `can`, `checked`, `radio`, `sub`, `href`), an `action()`, or a separator
  (`"-"` or `{ separator: true }`). Entries receive no arguments, so close over `target` in your callbacks.
- `when` — `(target) => boolean`. Return `false` to keep the browser's menu for that target (text fields, links, images
  people want to save).
- `label` — accessible name of the menu (for example "File actions").
- `menuClass` — extra classes on the floating panel (`.m-menu`).
- `class` — extra classes on the host around the children.
- `children` — the area that answers the right click.

## Example

```tsx
import { For } from "march";
import { ContextMenu } from "march/context-menu";
import { prompt, confirm } from "march/ui";

type File = { id: string; name: string };

function FileList(props: { files: () => File[]; rename: (id: string, name: string) => void; remove: (id: string) => void }) {
  const fileOf = (target: Element) => props.files().find((f) => f.id === target.closest("[data-id]")?.getAttribute("data-id"));
  return <ContextMenu label="File actions"
    // keep the browser menu outside the rows
    when={(target) => !!target.closest("[data-id]")}
    items={(target) => {
      const file = fileOf(target)!;
      return [
        { label: "Rename", shortcut: "F2", onSelect: async () => {
          const name = await prompt({ title: "Rename file", value: file.name });
          if (name) props.rename(file.id, name);
        } },
        "-",
        { label: "Delete", danger: true, onSelect: async () => {
          if (await confirm({ title: `Delete ${file.name}?`, danger: true, ok: "Delete" })) props.remove(file.id);
        } },
      ];
    }}>
    <ul class="files">
      <For each={props.files} key="id">{(f) => <li data-id={f().id} tabindex="0">{f().name}</li>}</For>
    </ul>
  </ContextMenu>;
}
```

## Accessibility and keyboard

The panel is a `menu` of `menuitem`s (`menuitemcheckbox` / `menuitemradio` for checked entries) named by `label`. The
first entry takes focus; ↑ ↓ Home End move between entries, Enter runs one, Escape closes and returns focus, Tab
closes. Shift+F10 and the Menu key open it on the focused element, so rows must be focusable (`tabindex="0"`, a link
or a button) for keyboard users to reach it.

## Common mistakes

- Building entries outside `items`: they would not know which element was clicked. Read the row from `target` on
  every opening.
- Using `target` directly as your row: it is the innermost element (a text span, an icon). Use `target.closest(...)`.
- Offering actions only in the context menu: touch and keyboard users may never find them. Show them elsewhere too.
- Turning off the browser menu everywhere: return `false` from `when` for inputs and links.
