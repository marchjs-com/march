`holdHint()` returns the sentence that teaches the Alt-hold trick: "Hold Alt to see shortcuts on the page." The text is
translated, so it follows the app language. Put it in a footer, a help page or an empty state next to
`ShortcutHints`, so people learn that holding a key reveals every shortcut.

## When to use

- A short tip line in a footer, a keyboard-shortcuts page or the help dialog.
- When you changed the hold key with `configureShortcutHints({ holdKey: "Control" })`: pass the same key name so the
  tip stays true.

## How it works

It returns a string through `t("Hold {0} to see shortcuts on the page.", { 0: key })`: the English sentence, or the
Turkish one when the app language is Turkish (the catalogue is registered by this module). It does not read the
manager's config: it does not know your `holdKey`, so you pass the name yourself. It returns a plain string at the time of
the call; inside JSX wrap it in a function (`{() => holdHint()}`) so it re-translates when the language changes.

## Parameters

- `key` — the key name to show, default `"Alt"`. Use the same name you gave `holdKey` (`"Alt"`, `"Control"`, `"Shift"`,
  `"Meta"`).

## Returns

A `string`.

## Example

```tsx
import { holdHint } from "march/managers/shortcut-hint/ui";

function Footer() {
  return (
    <footer class="m-muted">
      {/* A function, so the sentence follows language changes */}
      <small>{() => holdHint()}</small>
    </footer>
  );
}
```

## Common mistakes

- Showing the tip when hold is turned off (`holdKey: null`): the sentence would be wrong; leave it out.
- Calling it once at module load and caching the string: the language may change later.
