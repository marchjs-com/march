`ShortcutHints` makes keyboard shortcuts discoverable. Mount it once in your app shell and two things start working:
when a person **holds Alt** for a moment, a small badge appears on every control on the page that has a shortcut
("Ctrl+S" next to Save), and when they press **?**, a dialog lists every shortcut the app has, grouped. It draws nothing
itself while idle.

## When to use

- An app with several keyboard shortcuts (`hotkeys.bind`, `command` buttons with a shortcut, `data-hotkey`) that people
  would not otherwise find: mount **`<ShortcutHints />`** once.
- Only the list, inside your own help page: render `<ShortcutHelp />` there.
- Changing the hold key, delay or help key: `configureShortcutHints({ holdKey, holdMs, helpKey })` (the state lives in
  the manager, `shortcutHints`, which this component only draws).

## How it works

The manager (`march/managers/shortcut-hint`) listens for keys and holds the state: `visible()` and `helpOpen()`. This
component, which is lazy on purpose, reacts to those signals:

- While `visible()` is true it opens a decorative layer (`aria-hidden`) with one badge per element returned by
  `shortcutHints.targets()`: elements with `aria-keyshortcuts` or `data-hotkey`, not hidden, not disabled and inside the
  viewport. The badge sits at the element's start edge (RTL aware) and its text goes through `formatKey`, so it reads
  "Ctrl+S" on Windows and "⌘S" on a Mac. Badges are redrawn when the page scrolls.
- While `helpOpen()` is true it opens a dialog with `ShortcutHelp`, and clears the flag when the dialog closes.

Holding the key (default Alt, after 450 ms) shows the badges; releasing, pressing another key (a chord) or leaving the
window hides them. The help key defaults to `?`.

## Parameters

None.

## Returns

`null`: it renders nothing in place. It registers its effects and cleans them up with the component that mounted it.

## Example

```tsx
import { lazy } from "march/lazy";
import { configureShortcutHints } from "march/managers/shortcut-hint";

configureShortcutHints({ holdKey: "Alt", holdMs: 350 });
const ShortcutHints = lazy(() => import("march/managers/shortcut-hint/ui").then((m) => m.ShortcutHints));

function AppShell(props: { children?: unknown }) {
  return (
    <div>
      {props.children}
      {/* Mount once: badges on Alt-hold, shortcut list on "?" */}
      <ShortcutHints />
    </div>
  );
}
```

## Common mistakes

- Mounting it more than once: you get duplicate layers and two help dialogs.
- Expecting badges for shortcuts that are not attached to an element: global keys appear only in the help list; to
  badge a control, give it `data-hotkey="mod+k"` or `aria-keyshortcuts`.
- Setting `holdKey: null` and still expecting badges: holding is then off; call `shortcutHints.show()` yourself.
