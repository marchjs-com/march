`listNav(options)` builds a `keydown` handler for the **active-descendant pattern**: a text field keeps keyboard focus
while a list of options below it (a combobox, a select with search, a command palette) highlights one option at a time.
The arrows move the highlight, Enter picks it, and the field keeps receiving what the user types. It returns a function
you call from the field's `keydown`; the function returns `true` when it used the key.

## When to use

- A search or combobox field with a popup list and `aria-activedescendant`: **listNav()**.
- Buttons or tabs that take real focus one after another: `rovingFocus()`.
- Only the index arithmetic for your own grid: `moveCursor()`.

## How it works

You own the data and the highlight signal; `listNav` only translates keys:

- `count()` — the number of options right now.
- `active` — a signal with the highlighted index, `-1` for none. The handler writes it (`active.set(i)`).
- `onPick(i)` — Enter on a highlighted option.
- `isOpen()` — whether the list is open (default: always). `onOpen()` — called for ArrowUp / ArrowDown while it is
  closed, so the first arrow press opens the list.
- `loop` — ArrowDown on the last option goes to the first and ArrowUp on the first goes to the last (default true).
- `page` — options per Page Up / Down (default 10).
- `onMove(i)` — after every move, to scroll the option into view or announce it.

Key by key: ArrowDown / ArrowUp move (from "none", ArrowDown selects the first and ArrowUp the last option);
PageUp / PageDown jump by `page`; **Home / End only work with Ctrl or Cmd** (without them the keys move the text caret
in the field, so they are left alone, returning `false`); Enter calls `onPick` when an option is highlighted, otherwise
it returns `false` so the form can submit; any other key returns `false`. When it handles a key it calls
`preventDefault()`.

## Example

```tsx
import { signal } from "march";
import { listNav } from "march/behaviors/list-nav";

function Picker(props: { items: string[]; onChoose: (s: string) => void }) {
  let $open = false;
  const active = signal(-1);              // listNav reads and writes this signal
  const onKey = listNav({
    count: () => props.items.length,
    active,
    isOpen: () => $open,
    onOpen: () => { $open = true; },
    onPick: (i) => { props.onChoose(props.items[i]!); $open = false; },
    onMove: (i) => document.getElementById(`opt-${i}`)?.scrollIntoView({ block: "nearest" }),
  });
  return <div>
    <input role="combobox" aria-expanded={$open} aria-activedescendant={active() >= 0 ? `opt-${active()}` : undefined}
      on:keydown={(e) => { if (onKey(e)) return; if (e.key === "Escape") $open = false; }} />
    <If when={$open}>
      <ul role="listbox">
        <For each={props.items}>{(item, i) => <li id={`opt-${i()}`} role="option">{item()}</li>}</For>
      </ul>
    </If>
  </div>;
}
```

## Common mistakes

- Expecting Home / End to work without Ctrl: they belong to the text field.
- Not scrolling the highlighted option into view (`onMove`): the highlight moves out of sight.
- Passing a plain number for `active`: it must be a signal because the handler writes to it.
