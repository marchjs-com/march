`configureShortcutHints` sets which key reveals shortcut badges and which key opens the shortcut help list. The manager
(`shortcutHints`) makes shortcuts discoverable: holding a key (Alt by default) shows a small badge on every element
that has a shortcut, and pressing `?` opens a list of all the shortcuts you described. The manager only holds the
state and the keys; the `<ShortcutHints />` component from `march/managers/shortcut-hint/ui` draws the badges and the
dialog.

## When to use

- Alt conflicts with your app (a canvas tool, a browser menu key): choose `holdKey: "Shift"` or turn holding off.
- `?` is a character your users type often outside inputs, or you want another key for help.
- You use other elements as shortcut hosts (not `aria-keyshortcuts` or `data-hotkey`): change `selector`.

## How it works

`configureShortcutHints(config)` merges the options and disposes the live manager (its key listeners are removed and
the badges hide); the next use of `shortcutHints` starts a new one. An element counts as having a shortcut when it
matches `selector`; the badge text is read from it. The help list (`entries()`) merges the described bindings from the
hotkey manager and the shortcuts registered by UI helpers, grouped.

## Parameters

- `config.holdKey` — `"Alt"` (default), `"Control"`, `"Shift"` or `"Meta"`; `null` turns the hold gesture off (you can
  still call `show()` yourself).
- `config.holdMs` — how long the key is held before badges show. Default `450`.
- `config.helpKey` — key that opens the help list. Default `"?"`; `null` for none (call `openHelp()` yourself).
- `config.selector` — CSS selector of elements that have a shortcut. Default `"[aria-keyshortcuts],[data-hotkey]"`.

## Returns

Nothing (`void`).

## Example

```tsx
import { configureShortcutHints, shortcutHints, hotkeys } from "march/managers";
import { ShortcutHints } from "march/managers/shortcut-hint/ui";

configureShortcutHints({ holdKey: "Shift", holdMs: 600, helpKey: "F1" });

hotkeys.bind("mod+k", openSearch, { description: "Search", group: "General" });

// Mount once, near the root of the app
<ShortcutHints />;
```

## Common mistakes

- Forgetting to mount `<ShortcutHints />`: the manager works but nothing is drawn.
- Binding shortcuts without `description`: they work but do not appear in the help list.
