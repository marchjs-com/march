`renderItem(item, args, close)` draws one menu entry. It is what turns each element of a `MenuItem` list into DOM in
`Menu`, `ContextMenu` and every panel made with `menuPanel`, so all of them look and behave the same:

- a separator (`"-"` or `{ separator: true }`) becomes a `Divider` with `role="separator"`;
- an `action()` is first converted to a plain entry: its label, icon, `danger` and `key` (shown as the shortcut), its
  `disabled(...args)` state, and a select handler that calls `action.run(...args)` and swallows the rejection (the
  action already showed the error toast);
- a plain entry becomes a `ListRow` (small, wrapping text): `icon` at the start, the label, an optional `sub` line, and
  at the end a `CheckMark` (when `checked` is given) and the `shortcut` drawn with `Kbd`. `danger` adds the red look,
  `current` the tinted "you are here" look.

What the row is depends on the entry. With `href` it is a router link with `role="menuitem"`; the click is followed
normally and `close(false)` runs right after it (closing immediately would remove the link before the router's
document-level click handler sees it). Otherwise it is a `<button>` with `role="menuitem"` (or `menuitemcheckbox` /
`menuitemradio` with `aria-checked` for a `checked` entry), disabled when `disabled` is true; a click calls
`close(true)` first and then `onSelect(...args)`. All rows have `tabindex="-1"`: focus moves among them with the arrow
keys, not with Tab.

It is an internal building block exported for component authors. In app code describe entries in `Menu`'s `items`.

## Parameters

- `it` — the `MenuItem` to draw.
- `args` — arguments passed to `onSelect` and to an action's `run` / `disabled`.
- `close` — `(refocus: boolean) => void`, called when the entry is chosen (`true` for buttons, `false` for links).

## Returns

A DOM node: the `Divider` or the `ListRow` element.

## Example

A static list of entries inside your own `role="menu"` container:

```tsx
import { For } from "march";
import { renderItem, type MenuItem } from "march/ui";

function InlineMenu(props: { items: MenuItem[]; onClose: () => void }) {
  return <div role="menu" aria-label="Quick actions" class="m-menu">
    <For each={props.items}>{(it) => renderItem(it(), [], () => props.onClose())}</For>
  </div>;
}
```

## Common mistakes

- Expecting it to filter hidden entries: it draws whatever it gets. Filter with `itemVisible` first.
- Calling it for a list that changes and keeping the nodes: each call builds a new row; render inside a reactive
  function or `For` so rows follow the list.
