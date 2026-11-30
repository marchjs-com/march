`normalizeShortcut(combo)` turns a shortcut written any way you like into one canonical string, so two spellings of the
same shortcut compare equal. `"Shift+Ctrl+K"`, `"ctrl+shift+k"` and `"control+shift+K"` all become `"ctrl+shift+k"`.
The command manager uses it to find shortcut conflicts; you can use it whenever you compare or store shortcuts.

## When to use

- Comparing two shortcuts, using one as a map key, or detecting duplicates in your own registry.
- To bind keys or show a label do not use it: `hotkeys.bind(...)` already parses combos, and `formatKey` produces the
  label ("Ctrl+K" or the Mac symbol).

## How it works

The string is split on `+` and parsed (case-insensitive). `mod` means Ctrl on Windows and Linux and Cmd (`meta`) on a Mac;
`control` is `ctrl`, `cmd` is `meta`, `option` is `alt`. Key aliases are resolved: `esc` is `escape`, `del` is `delete`,
`up` is `arrowup`, `return` is `enter`, `space` is a space character, `plus` is `+`. The result lists modifiers in a fixed
order, `ctrl`, `meta`, `alt`, `shift`, and then the key, joined with `+`.

Because `mod` depends on the platform, the result for `"mod+s"` is `"ctrl+s"` on Windows and `"meta+s"` on a Mac: compare
normalized values on the same machine, and do not store them as a portable format.

## Parameters and returns

- `combo`: a string such as `"mod+shift+k"`.
- Returns the canonical string, for example `"ctrl+shift+k"`. An empty or modifier-only combo gives a string without a key.

## Example

```ts
import { normalizeShortcut, command, commands } from "march/managers";

normalizeShortcut("Shift+Ctrl+K");  // "ctrl+shift+k"
normalizeShortcut("mod+Esc");       // "ctrl+escape" on Windows, "meta+escape" on a Mac

// Two commands with different spellings still conflict:
command({ id: "a", title: "A", shortcut: "mod+k", run() {} });
command({ id: "b", title: "B", shortcut: "Control+K", run() {} });
commands.conflicts(); // [{ shortcut: "ctrl+k", ids: ["a", "b"] }] on Windows or Linux
```

## Common mistakes

- Comparing raw strings (`"mod+k" === "Ctrl+K"` is false).
- Persisting the normalized value and loading it on another platform.
