`focusManager` is the manager object behind `focus`. It owns the single focus instance (traps, modality, roving) and its
configuration. App code uses `focus`, `configureFocus()` and `disposeFocus()`; `focusManager` is for code that needs the
manager itself: asking whether it is running, reading its config, or passing it to generic tooling.

## When to use

- To trap, remember or rove focus, use `focus`.
- To switch off the `data-m-focus-visible` attribute, use `configureFocus({ markRoot: false })`.
- Use `focusManager` to ask about the manager: `focusManager.alive()` says whether the listeners exist without creating
  them, and `focusManager.config()` returns the current options.

## How it works

It is a `Manager<Focus, FocusConfig>` produced by `defineManager("focus", ...)`:

- `name` — `"focus"`, also the prefix of its events (`focus:modality`, `focus:trap`, `focus:release`, `focus:start`,
  `focus:dispose`).
- `get()` — the instance (created on the first call). The `focus` object calls this for you on each method.
- `alive()` — `true` while an instance exists.
- `configure(partial)` — merges options (`markRoot`) and disposes a live instance; the next use builds a new one. Active
  traps do not survive this, since disposing clears the trap list.
- `config()` — the current options. `dispose()` — drop the instance; it also removes `data-m-focus-visible` from `<html>`.

## Example

```ts
import { focusManager, focus } from "march/managers";
import { onManager } from "march/managers";

focusManager.alive();                 // false until something uses focus
focus.trap(document.querySelector("#panel") as HTMLElement);
focusManager.alive();                 // true

// react to the keyboard / pointer switch, for example to log it
onManager("focus:modality", (m) => console.log(m.detail)); // { modality: "keyboard" }
```

## Common mistakes

- Calling `focusManager.configure(...)` while a dialog is open: the instance is rebuilt and its trap is gone. Configure at
  start-up.
- Using `focusManager.get()` to see if it runs; that creates it. Use `alive()`.
