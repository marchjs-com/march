`formatKey` turns a shortcut written the way March writes it (`"mod+shift+k"`) into the text a person expects to see on
their own keyboard: `Ctrl+Shift+K` on Windows and Linux, `⇧⌘K` on a Mac. Use it whenever you show a shortcut in the UI:
in a tooltip, a menu row, a help dialog.

## When to use

- Showing a shortcut next to a label or in a tooltip: `formatKey("mod+s")`.
- A label plus its shortcut in one string: ``${label} (${formatKey("mod+s")})`` gives "Save (Ctrl+S)".
- A list of every described shortcut for a help dialog: `shortcuts()` already returns each one with its `label`
  produced by `formatKey`; you rarely call it yourself there.
- Registering the shortcut so it works: that is `key()`; `formatKey` only draws text and registers nothing.

## How it works

It parses the combination with `parseKey` and builds the label for the current platform (`isMac()`):

- **Windows / Linux**: modifiers in the order `Ctrl`, `Alt`, `Shift`, `Win` (the `meta` key), then the key, joined with
  `+`: `Ctrl+Alt+Shift+K`.
- **macOS**: symbols without separators, in the order `⌃` (ctrl), `⌥` (alt), `⇧` (shift), `⌘` (meta), then the key:
  `⇧⌘K`. Backspace is drawn `⌫` there.
- The main key is upper-cased (`k` becomes `K`); a few keys get names or arrows: `Space`, `Esc`, `Enter`, `Del`, `↑ ↓ ← →`
  and `Backspace`.
- `mod` is resolved by the platform first: `⌘` on a Mac, `Ctrl` elsewhere.

The result is a plain string; it is computed when you call it and does not change afterwards.

## Parameters

- `combo` — a string such as `"mod+k"`, `"ctrl+shift+p"`, `"alt+arrowup"`, `"?"`. Modifier names are case-insensitive
  (`mod`, `ctrl` / `control`, `cmd` / `meta`, `alt` / `option`, `shift`). The last part is the key.

## Returns

A `string`, the label for the current platform.

## Example

```tsx
import { formatKey, key, Button } from "march/ui";

function SaveBar(props: { save: () => void }) {
  // the shortcut works everywhere on the page and is removed with this component
  key("mod+s", props.save, { description: "Save the document" });
  return <Button variant="primary" on:click={props.save} title={`Save (${formatKey("mod+s")})`}>
    Save <kbd>{formatKey("mod+s")}</kbd>
  </Button>;
}
```

## Common mistakes

- Hard-coding `"Ctrl+S"` in a label: Mac users see the wrong key. Always label through `formatKey`.
- Expecting it to check the shortcut is valid or registered: it only formats text; an unknown name is shown upper-cased.
- Calling it on the server and sending the result to the browser: the label depends on the platform of the machine
  that ran it. Call it in the browser.
