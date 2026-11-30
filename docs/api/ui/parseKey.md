`parseKey` reads a shortcut string such as `"mod+shift+k"` and returns a plain object saying which key and which
modifiers it means. It is the first step of everything that works with shortcuts in March: `key()` uses it to register,
the shortcut matcher to compare with a keyboard event, `formatKey()` to draw the label. You call it yourself when you build your
own shortcut handling.

## When to use

- Checking a `KeyboardEvent` against a combination yourself: parse once, then compare the key and the modifiers.
- Reading what a shortcut string contains (for a settings screen that lets people rebind keys).
- Just registering a shortcut: use **key()**. Just drawing its label: use **formatKey()**. Neither needs `parseKey` in
  your code.

## How it works

The string is lower-cased and split at `+`. Each part is either a modifier or the key:

| Part | Sets |
|---|---|
| `mod` | `meta` on a Mac, `ctrl` elsewhere (see `isMac`) |
| `ctrl`, `control` | `ctrl` |
| `cmd`, `meta` | `meta` |
| `alt`, `option` | `alt` |
| `shift` | `shift` |
| anything else | `key` |

Key names are lower-case as `KeyboardEvent.key` reports them, with friendly aliases: `esc` → `escape`, `del` →
`delete`, `space` → `" "`, `up` / `down` / `left` / `right` → `arrowup` …, `plus` → `+`, `return` → `enter`. A trailing
empty part means the plus key itself (`"ctrl++"`). An empty or modifier-only string gives `key: ""`.

## Parameters

- `combo` — the shortcut string. Anything is converted with `String()` first.

## Returns

A `ParsedKey`: `{ key: string, ctrl: boolean, meta: boolean, alt: boolean, shift: boolean }`. A new object each call.

## Example

```tsx
import { parseKey } from "march/ui";

// parse once, outside the handler
const openPalette = parseKey("mod+k");

function Editor() {
  return <div tabindex="0" on:keydown={(e: KeyboardEvent) => {
    const k = openPalette;
    if (e.key.toLowerCase() === k.key && e.ctrlKey === k.ctrl && e.metaKey === k.meta && e.altKey === k.alt) {
      e.preventDefault();
      console.log("open the palette", openPalette); // { key: "k", ctrl: true, meta: false, … } on Windows
    }
  }}>…</div>;
}
```

## Common mistakes

- Parsing at module load and expecting `mod` to follow a later platform change: it is resolved at parse time.
- Writing sequences like `"g u"`: only one chord (modifiers plus one key) is supported.
- Comparing only `e.key` to `parsed.key`: also compare the modifiers, or `k` and `Ctrl+K` look the same. Leave Shift
  out of the comparison for symbol keys such as `?`, which need it on most layouts.
