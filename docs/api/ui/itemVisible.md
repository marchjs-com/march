`itemVisible(item, args)` decides whether a menu entry should be shown right now. `Menu` and `ContextMenu` call it for
every entry each time their panel draws, and leave out the entries for which it returns `false`. The rule depends on
the kind of entry:

- a separator (`"-"` or `{ separator: true }`): always `true` (Menu keeps separators; the More menu of
  `OverflowToolbar` tidies them separately);
- an `action()` object: `action.visible(...args)`, which is `false` when the current user lacks the action's `can`
  permission or its `hidden(...args)` option returns true;
- a plain entry: `true` unless `hidden` (a boolean or an accessor) is true or the user lacks its `can` permission
  (checked with `can()` of the access module).

Because it reads accessors and the access state, calling it inside a reactive function makes the menu update when a
permission or a `hidden` signal changes.

It is an internal building block exported for component authors. In app code you set `hidden` / `can` on the entry
(or `can` / `hidden` on the action) and Menu applies this rule for you.

## Parameters

- `it` — one `MenuItem`.
- `args` — the arguments of the menu (`Menu`'s `args`), passed to an action's `visible` check. Plain entries ignore
  them.

## Returns

`true` when the entry should be drawn, `false` when it should be left out.

## Example

```tsx
import { itemVisible, type MenuItem } from "march/ui";

// a custom command list built from the same entries as a Menu
function QuickActions(props: { items: MenuItem[]; row: unknown }) {
  const shown = () => props.items.filter((it) => itemVisible(it, [props.row]));
  return <p class="quick">{() => shown().length} actions available</p>;
}
```

## Common mistakes

- Expecting a `disabled` entry to be hidden: `disabled` keeps the entry visible and greyed; use `hidden` or `can` to
  remove it.
- Forgetting `args` for actions whose `hidden` depends on the row: the action then checks with no arguments.
