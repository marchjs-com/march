`hotkeyLabel(combo)` turns a shortcut written for code into the text you show a person: `"mod+k"` becomes `Ctrl+K` on
Windows and Linux and `⌘K` on a Mac; a sequence such as `"g h"` becomes `G H`. Use it wherever a shortcut appears in the
UI so the label always matches the platform.

## When to use

- Hints in tooltips, menu items and buttons: `Save (Ctrl+S)`.
- Your own help screen. If you only need a list of all bindings with ready labels, `hotkeys.list()` already returns
  `label` for each one.
- For a single chord with no sequences, `formatKey` from `march/ui` does the same; `hotkeyLabel` also understands spaces
  between steps.

## Parameters

- `combo` — the same string you pass to `hotkeys.bind`: chords joined by `+` (`"mod+shift+s"`, `"alt+enter"`, `"?"`), and
  steps of a sequence separated by spaces (`"g h"`). `mod` is the platform's main modifier (⌘ on Apple devices, Ctrl
  elsewhere).

## Returns

A display string, one label per step, joined by a space.

## Example

```tsx
import { hotkeys, hotkeyLabel } from "march/managers";
import { Button } from "march/ui";

hotkeys.bind("mod+s", save, { description: "Save", group: "File" });
hotkeys.bind("g h", goHome, { description: "Go home" });

export function SaveButton() {
  return (
    <Button on:click={save} title={`Save (${hotkeyLabel("mod+s")})`}>
      Save
    </Button>
  );
}

hotkeyLabel("g h"); // "G H"
```

## Common mistakes

- Showing the raw string (`mod+s`) to the user; it is a code, not a label.
- Computing the label once on the server: it depends on the user's platform, so call it in the browser.
