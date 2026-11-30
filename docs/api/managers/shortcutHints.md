`shortcutHints` makes keyboard shortcuts discoverable. When the user holds a key (Alt by default) for a moment, a small
badge appears on every element that has a shortcut. Pressing `?` opens a help list of every shortcut the app has
described. This export is the state and the key handling; the drawing is done by the `<ShortcutHints />` component,
which you mount once.

## When to use

- Apps with many shortcuts (editors, admin tools, mail): let people find them without reading docs.
- A "Keyboard shortcuts" button in a menu: `shortcutHints.openHelp()`.
- Building your own help dialog: read `shortcutHints.entries()` and `helpOpen()`.

## How it works

`shortcutHints` is a plain object whose methods go to the manager's one instance (created on first use):

- `visible()`, `show()`, `hide()`: whether badges are shown. Holding `holdKey` for `holdMs` (Alt, 450 ms) calls
  `show()`; releasing it, pressing another key with it (a chord such as Alt+S means the user knows the shortcut) or
  leaving the window calls `hide()`. Events: `shortcut-hint:show`, `shortcut-hint:hide`.
- `targets(root?)`: the elements that count as having a shortcut right now: those matching `selector` (default
  `[aria-keyshortcuts],[data-hotkey]`), skipping disabled ones and anything inside `hidden`, `inert` or
  `aria-hidden="true"`. Command buttons (`command:id`) set `aria-keyshortcuts` themselves, so they are found.
- `entries()`: reactive list of `{ combo, label, description, group, active }` from two sources, the hotkey manager's
  bindings and the `ui/keys` shortcuts, without duplicates. Only shortcuts that have a description appear.
- `openHelp()`, `closeHelp()`, `helpOpen()`: the help list. The `helpKey` (default `?`) is bound through the hotkey manager
  and opens it.
- `dispose()`: removes the key listeners and the help key and hides everything.

Options (`configureShortcutHints`): `holdKey` (`null` turns hold-to-show off), `holdMs`, `helpKey` (`null` for none),
`selector`.

## Example

```tsx
import { shortcutHints, configureShortcutHints } from "march/managers";
import { ShortcutHints } from "march/managers/shortcut-hint/ui";

configureShortcutHints({ holdKey: "Alt", holdMs: 300 });

export function App() {
  return (
    <>
      <button aria-keyshortcuts="Control+S">Save</button>
      <button on:click={() => shortcutHints.openHelp()}>Keyboard shortcuts</button>
      {/* draws the badges and the help dialog; mount it once */}
      <ShortcutHints />
    </>
  );
}
```

## Common mistakes

- Expecting badges without `<ShortcutHints />`: the manager only holds state.
- Adding shortcuts without `aria-keyshortcuts` or `data-hotkey`: badges find elements by that attribute.
- Registering hotkeys without a description and wondering why the help list omits them.
