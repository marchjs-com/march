`comboOf()` reads the keyboard shortcut an element advertises and returns it as a combo string such as
`"mod+shift+s"`. The shortcut-hint badges use it to know what to print next to each button; you can use it in a
tool that needs the same answer, for example a custom tooltip that shows the shortcut of any control.

## When to use

- You have an element and want its shortcut text: `formatKey(comboOf(el))` gives "Ctrl+Shift+S" or "⌘⇧S" for the
  platform.
- To list shortcuts of the whole app (including ones not attached to an element), use `shortcutHints.entries()`.

## How it works

An element can declare its shortcut in two ways, and `comboOf` checks them in this order:

1. `data-hotkey="mod+shift+s"`: March's own attribute; the value is returned as written.
2. `aria-keyshortcuts="Control+Shift+S"`: the standard ARIA attribute. If it lists several shortcuts separated by
   spaces, the first is taken, and the result is lower-cased (`"control+shift+s"`).

Buttons bound to a command with `command:id` set `aria-keyshortcuts` themselves, so they are found too. If
the element has neither attribute it returns `null`. It only reads attributes; it does not check whether the shortcut is
actually bound.

## Parameters

- `el` — the element to read.

## Returns

The combo string, or `null`.

## Example

```ts
import { comboOf } from "march/managers/shortcut-hint";
import { formatKey } from "march/ui";

const save = document.querySelector<HTMLElement>("#save")!;
save.setAttribute("data-hotkey", "mod+s");
const combo = comboOf(save);                       // "mod+s"
if (combo) save.title = `Save (${formatKey(combo)})`; // "Save (Ctrl+S)" or "Save (⌘S)"
```

## Common mistakes

- Expecting both attributes to combine: `data-hotkey` wins and `aria-keyshortcuts` is not read when it exists.
- Passing the result to a display directly: `aria-keyshortcuts` values use ARIA names (`Control`); run it through
  `formatKey` for a platform-correct label.
