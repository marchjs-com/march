`configureHotkeys` sets the timing rule for key sequences in the hotkey manager. The manager (`hotkeys`) lets you bind
keyboard shortcuts such as `mod+k` or a sequence like `g h` ("press g, then h"), group them in scopes, pause them, and
list them for a help screen. A sequence needs a time limit between its keys, and that limit is the only option.

## When to use

- Sequences feel too hurried or too slow for your audience: raise or lower `sequenceTimeout`.
- If you only bind single chords (`mod+s`) nothing here matters; skip it and call `hotkeys.bind()`.

## How it works

`configureHotkeys(config)` merges the options and disposes the live manager: the `keydown` listener is removed and
every binding and scope is forgotten. The next use of `hotkeys` builds a new instance. `hotkeys` forwards to the
current instance, so the imported object stays valid. Because bindings are lost, configure at start-up before any
`bind()`.

While a sequence is in progress, `hotkeys.pending()` returns the keys typed so far (for a "G…" hint). If the next key
does not continue the sequence, it is treated as a fresh start. If a binding for `g` and another for `g h` both
exist, `g` runs after the timeout when `h` does not follow.

## Parameters

- `config.sequenceTimeout` — milliseconds allowed between two keys of a sequence. Default `1000`. When it runs out the
  typed prefix is cleared (or the shorter binding runs).

## Returns

Nothing (`void`).

## Example

```ts
import { configureHotkeys, hotkeys } from "march/managers";

// Give people 1.5 seconds between "g" and "h"
configureHotkeys({ sequenceTimeout: 1500 });

hotkeys.bind("g h", goHome, { description: "Go home", group: "Navigation" });
hotkeys.bind("mod+k", openSearch, { description: "Search" });
```

## Common mistakes

- Configuring after bindings exist: they are removed with the old instance.
- Setting a very long timeout: a lone `g` then swallows the next keys for that long.
