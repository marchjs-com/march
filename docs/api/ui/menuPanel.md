`menuPanel(options)` draws the floating panel of a menu without a trigger. It is the one panel shared by `Menu`,
`ContextMenu` and the tab menu of `DockLayout`: a `Popover` panel with `role="menu"`, placed next to an anchor element,
that lists the entries with `renderItem` and handles the keyboard (↑ ↓ Home End move between entries, Escape closes and
asks to return focus, Tab closes). You use it when you already have your own way of opening the menu (a split button,
a canvas click, a custom trigger) and want the exact look and behaviour of March's menus.

It is an internal building block exported for component authors. In app code use `Menu` (a button with a menu) or
`ContextMenu` (right-click).

## Parameters

`options` is an object:

- `anchor` — required. `() => Element | undefined`: the element the panel is placed by.
- `open` — required. `() => boolean`: whether the panel is shown. Usually a signal you own.
- `close` — required. `(refocus?: boolean) => void`: called when the panel wants to close. `refocus` is true after
  Escape or after choosing a button entry; then move focus back to where it came from. Set your `open` signal to false
  here: the panel does not close itself.
- `items` — required. `() => readonly MenuItem[]`: the entries for this opening. Filter them with `itemVisible` first;
  `menuPanel` does not hide entries itself.
- `args` — `() => unknown[]`: arguments passed to `onSelect` and actions.
- `label` — the panel's accessible name (string or accessor).
- `id` — the panel's id (point your trigger's `aria-controls` at it).
- `class` — a class on the panel (added to `m-menu`).
- `placement` — default `"bottom-start"`; it flips when there is no room.
- `ref` — receives the panel element (to focus the first entry with `menuItems`).

## Returns

A node to place in your component (the Popover region). It renders the panel in the floating layer while `open()` is
true and nothing otherwise.

## Example

A split button: the main part runs the default action, the arrow opens a menu of alternatives.

```tsx
import { signal } from "march";
import { Button, IconButton, menuPanel, menuItems, type MenuItem } from "march/ui";
import { chevronDown } from "march/icons";

function SplitSave(props: { save: () => void; items: MenuItem[] }) {
  const open = signal(false);
  let arrow: HTMLElement | undefined, panel: HTMLElement | undefined;
  return <span class="split">
    <Button variant="primary" on:click={props.save}>Save</Button>
    <IconButton ref={(el: HTMLElement) => { arrow = el; }} icon={chevronDown} label="More save options"
      aria-haspopup="menu" aria-expanded={() => String(open())} aria-controls="save-menu"
      on:click={() => { open.set(true); queueMicrotask(() => menuItems(panel)[0]?.focus()); }} />
    {menuPanel({
      id: "save-menu", label: "Save options", anchor: () => arrow, open, items: () => props.items,
      close: (refocus) => { open.set(false); if (refocus) arrow?.focus(); },
      ref: (el) => { panel = el; }, placement: "bottom-end",
    })}
  </span>;
}
```

## Common mistakes

- Not setting `open` to false in `close`: Escape, Tab and choices then leave the panel open.
- Passing unfiltered items: hidden entries and entries the user may not use appear. Filter with `itemVisible`.
- Expecting focus to move into the panel by itself: it does not (Menu does it with `menuItems(panel)[0]?.focus()`).
