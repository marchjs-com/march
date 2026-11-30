`hotkeyManager` is the manager object behind `hotkeys`. It owns the single keyboard-shortcut instance and its
configuration. App code uses `hotkeys`, `configureHotkeys()` and `disposeHotkeys()`; `hotkeyManager` is for code that needs
the manager itself.

## When to use

- To bind keys, enter scopes or list shortcuts, use `hotkeys`.
- To change the pause allowed between the keys of a sequence, use `configureHotkeys({ sequenceTimeout: 1500 })`.
- Use `hotkeyManager.alive()` to ask "is the key listener installed?" without installing it, and
  `hotkeyManager.config()` to read the options.

## How it works

It is a `Manager<Hotkeys, HotkeyConfig>` produced by `defineManager("hotkey", ...)`:

- `name` — `"hotkey"`; events are `hotkey:bind`, `hotkey:run`, `hotkey:scope`, plus `hotkey:start` and `hotkey:dispose`.
- `get()` — the instance. The first call adds one `keydown` listener on `document`; the `hotkeys` object calls this for you.
- `alive()`, `config()` — whether an instance exists, and the current options (`sequenceTimeout`, default 1000 ms).
- `configure(partial)` — merges options and disposes a live instance. Disposing removes all bindings and scopes, so call
  it at start-up, before binding.
- `dispose()` — remove the listener and every binding; the next use starts empty.

## Example

```ts
import { hotkeyManager, configureHotkeys, hotkeys } from "march/managers";

configureHotkeys({ sequenceTimeout: 1500 }); // "g" then "h" may be 1.5 s apart

hotkeyManager.alive();                   // false: nothing bound yet
hotkeys.bind("g h", goHome);
hotkeyManager.alive();                   // true
hotkeyManager.config().sequenceTimeout;  // 1500
```

## Common mistakes

- Configuring after you bound shortcuts: the manager is rebuilt and the bindings are gone. Configure first.
- Calling `hotkeyManager.dispose()` and expecting the components' bindings to come back; bind again.
