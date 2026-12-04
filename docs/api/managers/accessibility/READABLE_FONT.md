`READABLE_FONT` is the default easy-to-read font of the accessibility manager: a CSS font stack that prefers openly
licensed reading fonts when the person has them installed (OpenDyslexic, Atkinson Hyperlegible, Lexend) and falls back
to wide, clear system faces (Verdana, Tahoma). It is what the `dyslexiaFont` preference switches the whole app to. No
font file is shipped or downloaded.

## When to use

- Keep the default and let people turn it on: nothing to do, `a11y.set({ dyslexiaFont: true })` uses it.
- Ship a font of your own: `configureA11y({ readableFont: { family: "Lexend, sans-serif", url: "/fonts/lexend.css" } })`;
  the stylesheet at `url` is added once, the first time the preference is turned on.
- Build on the default: put your family in front of `READABLE_FONT.family`.

## How it works

With `dyslexiaFont` on, the manager sets `--m-a11y-font` on `<html>` to the stack and the stylesheet points the theme's
font tokens (`--m-font`, `--m-font-display`) and every text and form control at it. Turning it off removes the variable;
the page's own fonts come back. Code (`--m-font-mono`) keeps its monospace face.

## Value

`ReadableFont` — `{ family: string; url?: string | null }`; the default has no `url`.

## Example

```tsx
import { configureA11y, READABLE_FONT } from "march/managers/accessibility";

// a reading font the app hosts itself, the default stack behind it
configureA11y({ readableFont: { family: `"Atkinson Hyperlegible", ${READABLE_FONT.family}`, url: "/fonts/atkinson.css" } });
```

## Common mistakes

- Loading a font from a third-party host: the page's CSP must allow it, and the visitor's address is sent there; host
  the file yourself.
- Changing `--m-font` by hand while the preference is on: the manager owns that variable while it is on.
