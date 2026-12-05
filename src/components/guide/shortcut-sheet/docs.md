# ShortcutSheet

The keyboard shortcut cheat sheet. "?" (or Ctrl+/ and ⌘/; your own keys with `openKeys`; never while typing in a
field) opens a Dialog that lists the shortcuts in groups: every binding described in the HotkeyManager
(`march/managers/hotkey`), the commands with a shortcut (`march/managers/command`, loaded only when it is listed), or
your own list. Each row has its keys as Kbd caps in the platform's notation (⌘K on a Mac, Ctrl+K elsewhere; the
sequence "g h" as G then H; alternatives joined by "or"), a search filters by action or by key ("ctrl k", "⌘",
"save"), and the groups flow into as many columns as fit the width. `inline` draws the same sheet in the page.

```tsx
import { ShortcutSheet } from "march/guide";
import { hotkeys } from "march/managers/hotkey";

hotkeys.bind("mod+k", openSearch, { description: "Search", group: "General" });
hotkeys.bind("g h", goHome, { description: "Go home", group: "Navigation" });
<ShortcutSheet />
```

Your own list, opened from a help menu, or drawn on a help page:

```tsx
let $help = false
<Button on:click={() => $help = true}>Shortcuts</Button>
<ShortcutSheet bind:open={$help} shortcuts={[
  { keys: "mod+z", description: "Undo", group: "Editing" },
  { keys: ["mod+shift+z", "mod+y"], description: "Redo", group: "Editing" },
]} />
<ShortcutSheet inline sources={["commands"]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `shortcuts` | `{ keys, description, group, active }[]` / accessor | | your own rows; `keys` is a combo, a sequence ("g h") or a list of alternatives |
| `sources` | `("hotkeys" \| "commands")[]` | both without `shortcuts`, none with it | registries listed besides `shortcuts` |
| `open` / `bind:open` | `boolean` / accessor | | the dialog look's open state (own state without it) |
| `setOpen`, `onOpenChange` | `(open) => void` | | written back / told when it opens or closes |
| `openKeys` | combo · combo[] · `false` | `["?", "mod+/"]` | keys that open it (HotkeyManager; skipped while typing and under another dialog) |
| `inline` | `boolean` | `false` | in the page, without a dialog (no opening keys) |
| `search` | `boolean` | `true` | the search field |
| `columnWidth` | `number` (px) | `260` | narrowest column; as many as fit |
| `groupOrder` | `string[]` | | these groups first |
| `showInactive` | `boolean` | `true` | rows that do not work here, dimmed; false hides them |
| `hint` | `boolean` | `true` | the "Press ? anytime to see this list" line |
| `labels` | `{ title, search, empty, noMatch(q), other, then, or, unavailable, hint(key) }` | translated | every text |
| `motion` | `stagger` · `none` · `false` · `(columns) => playback` | `stagger` | how the groups come in |
| `dialogMotion` | `scale` · `fade` · `rise` · `none` | `scale` | the dialog's entrance |
| `class` | | | on the sheet |

## Accessibility

The dialog is named "Keyboard shortcuts" and focus starts in the search field; Escape closes it and focus returns.
Each group is a section with a heading and a description list: the action is the term (`dt`), its keys the
definition (`dd`), named in words for screen readers ("Ctrl+Shift+Z, Ctrl+Y") while the caps themselves are hidden
from them. The opening keys never fire while typing in a field. Dimmed rows say "Not available here" on hover. With
reduced motion or `motion={false}` the groups appear without movement.

## Composed of

Dialog (the window), Kbd (the key caps), SearchBox (the filter), Empty (nothing listed / no match).
