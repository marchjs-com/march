`shortcutHintManager` is the lifecycle handle of the shortcut hint manager, the object behind `shortcutHints`. Use
`shortcutHints` to show badges and open the help list; use this handle to check that the manager runs, read its options
or shut it down. `shortcutHints.dispose()` and `shortcutHintManager.dispose()` do the same.

## When to use

- Showing hints, opening help, reading `entries()`: `shortcutHints`.
- Options: `configureShortcutHints({ holdKey, holdMs, helpKey, selector })`, which is
  `shortcutHintManager.configure(...)`.
- Checking or stopping: `alive()`, `config()`, `dispose()`.

## Members

- `name`: `"shortcut-hint"`, the prefix of its events (`shortcut-hint:show`, `shortcut-hint:hide`). Note the hyphen:
  `managerChannelOf("shortcut-hint")`.
- `get()`: the instance, created on first call (the key listeners and the help key are added then). Reactive: bindings
  follow a re-created instance.
- `alive()`: whether an instance exists.
- `config()`:
  - `holdKey` key held to show badges, default `"Alt"` (`"Control"`, `"Shift"`, `"Meta"` also work; `null` disables);
  - `holdMs` how long it is held first, default 450;
  - `helpKey` shortcut that opens the help list, default `"?"`, `null` for none;
  - `selector` which elements count as having a shortcut, default `"[aria-keyshortcuts],[data-hotkey]"`.
- `configure(partial)`: merges options and disposes the live instance (badges hide, the help list closes); the next use
  builds a new one.
- `dispose()`: removes the listeners and the help key, hides the badges and closes the help.

## Example

```ts
import { shortcutHintManager, configureShortcutHints, shortcutHints } from "march/managers";

// Hold Control (instead of Alt) for a quarter of a second; no "?" shortcut.
configureShortcutHints({ holdKey: "Control", holdMs: 250, helpKey: null });

shortcutHints.show();
console.log(shortcutHintManager.alive());           // true
console.log(shortcutHintManager.config().holdKey);  // "Control"

shortcutHintManager.dispose();                      // hides everything
```

## Common mistakes

- Changing options while the help dialog is open: the re-configure closes it.
- Using the hyphen-less name `"shortcutHint"` when listening to events: the manager name is `"shortcut-hint"`.
