`isSep(item)` tells whether a menu entry is a separator. In a `MenuItem` list (used by `Menu`, `ContextMenu` and the
More menu of `OverflowToolbar`) a separator can be written two ways: the string `"-"` or the object
`{ separator: true }`. `isSep` accepts both and returns `true` for them, `false` for every other entry (a plain item, an
`action()`). It is also a TypeScript type guard, so after `if (isSep(it))` the compiler knows `it` is a separator,
and in the `else` branch that it is a real entry with a label.

It is an internal building block exported for component authors who draw or process menu entries themselves. In app
code you only write `"-"` in your `items`.

## Parameters

- `it` — one `MenuItem`: a `MenuItemSpec`, an `Action`, `"-"` or `{ separator: true }`.

## Returns

`true` when the entry is a separator, otherwise `false`.

## Example

Counting the entries a menu will really show, ignoring separators, to decide whether to render the menu at all:

```tsx
import { If } from "march";
import { Menu, isSep, itemVisible, type MenuItem } from "march/ui";
import { more } from "march/icons";

function RowMenu(props: { items: MenuItem[]; row: unknown }) {
  // hide the trigger when no real entry is left for this row
  const real = () => props.items.filter((it) => !isSep(it) && itemVisible(it, [props.row])).length;
  return <If when={real() > 0}>
    <Menu icon={more} label="Row actions" items={props.items} args={[props.row]} />
  </If>;
}
```

## Common mistakes

- Using `"—"` or `"---"` as a separator: only the single string `"-"` is one. Any other string is neither a separator nor a
  valid entry.
- Checking `it === "-"` yourself: it misses `{ separator: true }`. Use `isSep`.
