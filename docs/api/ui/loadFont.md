`loadFont(font, options)` adds a web font to the page so that `font-family: "Name"` really draws in it. It builds the
stylesheet address, adds it once to the document head and waits until the font face has arrived. It returns a promise of
`true` when the font is ready and `false` when there was nothing to load or the load failed.

## When to use

- You apply a font yourself (a theme, a heading, a `<canvas>`) and must be sure it is on the page before you measure or
  draw with it.
- You want to preload the fonts a screen will need: `await loadFont("Inter", { weights: [400, 700] })`.
- You use FontPicker: its `load` prop (default true) already calls this when a font is picked. You only call it
  yourself for fonts that did not come from the picker, or when you set `load={false}`.
- You already have the stylesheet address (a `<link>` you wrote, a self-hosted file): add it with **loadFontSheet()**.

## How it works

`font` is a family name or a `FontFamily` (or anything with `family` and `source`). A system font (`source: "system"`)
needs no loading and resolves `false` at once. Otherwise `loadFont` asks `fontUrl()` for the address from
`options.source` (default: Google Fonts) and passes it to `loadFontSheet()`, which adds a `<link rel="stylesheet">` the
first time that exact address is seen and then waits for the face with `document.fonts.load()`.

- `weights` - the upright weights to bring (default `[400]` when you give neither weights nor italics).
- `italics` - weights that should come as italic. If you give only `italics`, only italics are loaded.
- `text` - bring only the letters of this text (a tiny file, good for a preview); without it the whole font comes.
- `source` - `"google"` (default), the address of your own `/css2` server, a function that returns the address, or
  `false` to never load (the call resolves `false`). When the page runs in a browser extension, a kiosk or behind a CSP,
  point this at your own server.

Calling it again with the same options is cheap: the sheet is added once and the promise is shared. The first request
tells the font server the visitor's address; if that matters, serve the fonts yourself with `source`.

## Parameters

- `font` - `string | FontFamily`.
- `options` - `{ source?, weights?, italics?, text? }`.

## Returns

`Promise<boolean>`: `true` when the stylesheet loaded (and the face was asked for), `false` for a system font, a
`false` source, no `document` (server rendering) or a failed request. A failed address is forgotten, so a later call tries
again.

## Example

```tsx
import { loadFont, fontStack } from "march/ui";

export function Poster() {
  let $ready = false;
  loadFont("Bebas Neue").then((ok) => ($ready = ok));

  return (
    <h1 style={{ fontFamily: $ready ? fontStack({ family: "Bebas Neue", category: "display" }) : "sans-serif" }}>
      SALE
    </h1>
  );
}
```

## Common mistakes

- Passing a name and expecting it to also set the font on elements: it only makes the font available. Set
  `font-family` (see `fontStack()`).
- Awaiting it on the server: with no `document` it resolves `false`.
- Loading a whole family for a preview: pass `text` so only the needed letters are downloaded.
