`Kbd` draws a keyboard key or a shortcut as a small raised key cap: "Press `<Kbd>Esc</Kbd>` to close",
"Search `<Kbd keys="mod+k" />`". It renders a real `<kbd>` element, the HTML element for keyboard input. With `keys` it
also writes the shortcut for the person's platform, so one string gives "⌘K" on a Mac and "Ctrl+K" on Windows and
Linux, the same way March's shortcut system (`key()`, `formatKey`, the shortcut list) reads and shows it.

## When to use

- A key or shortcut in a hint, a menu item, a tooltip or a help page: **Kbd**.
- A shortcut inside a plain string (a `title`, a tooltip text), where a node cannot go: `formatKey("mod+s")` from
  `march/ui` returns the same text ("Ctrl+S" / "⌘S").
- A block of terminal commands: **CodeView** with `lang="sh"`; a code word in a sentence: `<code>`.

## How it works

`Kbd` runs once and returns `<kbd class="m-kbd">`.

- With `keys`, the text is `formatKey(keys)`: the string is split at `+`, read case-insensitively, and written for
  the platform. Modifiers: `mod` (⌘ on Apple platforms, Ctrl elsewhere), `ctrl` / `control`, `cmd` / `meta`,
  `alt` / `option`, `shift`. Key aliases: `esc`, `del`, `space`, `up` / `down` / `left` / `right`, `return`, `plus`.
  Named keys get short labels (Esc, Enter, Space, Del, arrows ↑ ↓ ← →); any other key is upper-cased (`k` → `K`).
  On macOS modifiers are symbols joined without separators (`⌃⌥⇧⌘`); elsewhere words joined with `+`
  (`Ctrl+Alt+Shift+Win`).
- `keys` may be an accessor or signal; the text updates when it changes.
- Without `keys`, the children are shown as written (`<Kbd>Tab</Kbd>`, an icon, anything).
- The look comes from `kbd.css`: a bordered surface with a bottom shadow, small muted text, at least 1.25rem wide so
  a single letter is a square key.

## Props

- `keys` — a shortcut string such as `"mod+k"`, `"shift+enter"`, `"ctrl+alt+del"`. String or accessor. When given,
  children are ignored.
- `children` — the key text when `keys` is not given.
- `class` — your own classes next to `m-kbd`.

## Example

```tsx
import { Kbd, Button } from "march/ui";

function SearchHint(props: { open: () => void }) {
  return <p class="hint">
    {/* written per platform: ⌘K on a Mac, Ctrl+K elsewhere */}
    <Button variant="link" on:click={props.open}>Search</Button> with <Kbd keys="mod+k" />,
    close with <Kbd>Esc</Kbd>.
  </p>;
}

function SaveShortcut() {
  let $advanced = false;
  // a live shortcut: the label follows the signal
  return <label>
    <input type="checkbox" bind:checked={$advanced} /> Save as copy
    <Kbd keys={$advanced ? "mod+shift+s" : "mod+s"} />
  </label>;
}
```

## Accessibility and keyboard

`<kbd>` is announced as keyboard input by screen readers that report it, and the text is real text. A macOS symbol
string such as "⌘K" may be read letter by letter; when the shortcut is the whole point of an element, also say it in
words nearby or in an `aria-label`. `Kbd` itself is not focusable and does nothing on its own: it only shows a key.
Register the shortcut separately (`key()` from `march/ui`).

## Common mistakes

- Writing the platform yourself (`<Kbd>Ctrl+K</Kbd>`): Mac users see the wrong key. Use `keys="mod+k"`.
- Expecting `Kbd` to register the shortcut: it is display only.
- Splitting one shortcut into several `Kbd` elements with `+` between them for `keys`: one `Kbd keys="mod+shift+p"`
  already writes the whole combination.
