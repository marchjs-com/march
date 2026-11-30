`matches(e, combo)` answers one question: does this keyboard event press this key combination? You write the
combination the way people read it (`"mod+s"`, `"shift+enter"`, `"escape"`), and it compares it with the event's key and
modifier flags. It is the same matching the global shortcut registry (`key()`) uses, exported on its own so a component
can handle its own keys in its own `keydown` handler without registering anything page-wide.

## When to use

- A key that only matters while one element has focus (Enter in a list row, Escape in a popover, mod+Enter in a comment
  box): **matches** inside that element's `onKeyDown`.
- A shortcut that should work anywhere on the page and show up in a help dialog: **key()** from `march/ui`; it registers,
  cleans up with its owner and lists described shortcuts.
- Undo and redo keys of an editor: **undoKeys** handles mod+Z, mod+Shift+Z and mod+Y in one call.
- Only the label of a shortcut ("Ctrl+S" / "⌘S"): **formatKey** or **labelWithKey**.

## How it works

The combination is parsed (`parseKey`) into `{ key, ctrl, meta, alt, shift }`: parts are split on `+`, case does not
matter, `mod` becomes Meta (⌘) on Apple platforms and Ctrl elsewhere, and aliases are resolved (`esc` → `escape`, `del`
→ `delete`, `space` → `" "`, `up` / `down` / `left` / `right` → the arrow keys, `plus` → `+`, `return` → `enter`; `ctrl++`
means Ctrl and the plus key). Then:

- the event's `key`, lower-cased, must equal the parsed key exactly (so `"s"` matches `s` and `S`);
- Ctrl, Meta and Alt must be exactly as written: `"mod+s"` does not match Ctrl+Alt+S;
- Shift must be exactly as written for letters and digits, but is **ignored for symbol keys**, because typing `?`, `!` or
  `+` needs Shift on most keyboard layouts.

You can pass an already parsed object instead of a string; parse once with `parseKey` when a handler runs very often.
It reads nothing global and has no side effects; it does not call `preventDefault` for you.

## Parameters

- `e` — the `KeyboardEvent` (from `onKeyDown`, `on:keydown` or `addEventListener("keydown", …)`).
- `combo` — the combination as text (`"mod+k"`, `"alt+arrowup"`, `"/"`, `"shift+?"`) or a `ParsedKey` from `parseKey`.
  Single chords only: sequences such as `"g u"` are not supported.

## Returns

`true` when the event is that combination, `false` otherwise.

## Example

```tsx
import { matches } from "march/ui";

function CommentBox(props: { send: (text: string) => void }) {
  let $text = "";
  const onKeyDown = (e: KeyboardEvent) => {
    // mod+Enter sends: Ctrl+Enter on Windows / Linux, Cmd+Enter on a Mac
    if (matches(e, "mod+enter")) {
      e.preventDefault();
      props.send($text);
      $text = "";
    }
    // Escape clears the draft
    else if (matches(e, "escape")) $text = "";
  };
  return <textarea bind:value={$text} onKeyDown={onKeyDown} aria-label="Comment" />;
}
```

## Common mistakes

- Comparing `e.key` by hand (`e.key === "s" && e.ctrlKey`): it breaks on a Mac, where the primary modifier is ⌘, and on
  Caps Lock. `matches(e, "mod+s")` covers both.
- Expecting a sequence (`"g g"`) to match: only single chords are understood.
- Forgetting `e.preventDefault()` for keys the browser also uses (mod+S saves the page, mod+P prints): `matches` only
  answers, it does not stop the browser.
- Writing `"shift+/"` to catch `?`: the event's key is then `?`, not `/`. Write `"?"` (Shift is ignored for symbols).
