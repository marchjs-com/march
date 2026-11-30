`ariaKeys(combo)` turns a shortcut written the March way into the text assistive technology expects in the
`aria-keyshortcuts` attribute. You write `"mod+shift+k"` once; this function makes `"Control+Shift+K"` (on Windows and
Linux) or `"Meta+Shift+K"` (on a Mac), so a screen reader can tell the person which keys trigger a control.

## When to use

- You build your own button, menu item or toolbar control for a shortcut and want it announced:
  `el.setAttribute("aria-keyshortcuts", ariaKeys("mod+s"))`.
- Not needed for `command:id` elements: they already set the attribute from the command's `shortcut` with this function.
- To show the shortcut to sighted users as a label (`⌘S`, `Ctrl+S`), use the key-label helpers of the UI, not this.

## Parameters and returns

`ariaKeys(combo: string): string`. `combo` is a `+`-separated combination: modifiers `mod` (Cmd on Mac, Ctrl elsewhere),
`ctrl`, `meta`/`cmd`, `alt`, `shift`, and one key. It returns the modifiers in the fixed order `Control`, `Meta`, `Alt`,
`Shift`, then the key: a single character is upper-cased (`"s"` becomes `"S"`), a named key gets a leading capital
(`"enter"` becomes `"Enter"`, `"escape"` becomes `"Escape"`). The result depends on the platform because of `mod`.

## Example

```tsx
import { ariaKeys } from "march/managers";

ariaKeys("mod+s");          // "Control+S" on Windows/Linux, "Meta+S" on a Mac
ariaKeys("mod+shift+k");    // "Control+Shift+K"
ariaKeys("alt+enter");      // "Alt+Enter"

export const SaveLink = () => (
  <button aria-keyshortcuts={ariaKeys("mod+s")} on:click={() => save()}>Save</button>
);
```

## Common mistakes

- Setting `aria-keyshortcuts` without binding the keys: the attribute only describes; it does not make the shortcut work.
- Hard-coding `"Control+S"` for every platform; use `mod`.
