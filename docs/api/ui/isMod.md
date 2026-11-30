`isMod(e)` tells whether the platform's primary modifier is held during an event: Ctrl on Windows and Linux, ⌘ (Meta)
on a Mac. It is what "mod" means in March's key combinations (`"mod+s"`), as a plain check you can use in any event
handler, keyboard or pointer: a click with Ctrl / ⌘ to open in a new tab, to add an item to a selection, or to keep a
menu open.

## When to use

- A pointer action that changes with the modifier (mod+click selects several rows, mod+wheel zooms a canvas): **isMod** in
  the `click`, `pointerdown` or `wheel` handler.
- A full key combination (mod+S, mod+Shift+Z): **matches(e, "mod+shift+z")**, which also checks the key and the other
  modifiers.
- A page-wide shortcut: **key("mod+k", fn)**.

## How it works

It returns `e.ctrlKey || e.metaKey`. That is deliberately loose: it does not ask the platform, it accepts either key. On a
Mac, Ctrl+click is the system's right click and ⌘ is the expected modifier; on Windows the Meta key is the Windows key,
which rarely reaches a page. Accepting both means the check works with the keyboard people actually have (a Windows
keyboard on a Mac, a remote desktop) without guessing the platform. It only reads the two flags, so any object with
`ctrlKey` and `metaKey` works: `KeyboardEvent`, `MouseEvent`, `PointerEvent`, `WheelEvent`.

## Parameters

- `e` — an event (or any object) with boolean `ctrlKey` and `metaKey`.

## Returns

`true` when Ctrl or ⌘ is held, `false` otherwise.

## Example

```tsx
import { isMod } from "march/ui";
import { For } from "march";

function FileList(props: { files: { id: string; name: string }[] }) {
  let $selected: string[] = [];
  const pick = (e: MouseEvent, id: string) => {
    // mod+click adds to (or removes from) the selection; a plain click selects only this file
    if (isMod(e)) $selected = $selected.includes(id) ? $selected.filter((x) => x !== id) : [...$selected, id];
    else $selected = [id];
  };
  return <ul role="listbox" aria-multiselectable="true">
    <For each={props.files} key="id">{(f) =>
      <li role="option" aria-selected={$selected.includes(f().id)} onClick={(e: MouseEvent) => pick(e, f().id)}>{f().name}</li>}
    </For>
  </ul>;
}
```

## Common mistakes

- Checking only `e.ctrlKey`: Mac users hold ⌘, so the feature never works for them.
- Using `isMod` to recognise a shortcut: mod+Alt+S also passes it. For keys, use `matches(e, "mod+s")`.
- Relying on mod+click alone for an action: keyboard and touch users need another way (a checkbox, a menu item).
