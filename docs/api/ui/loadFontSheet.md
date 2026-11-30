`loadFontSheet(url, face?)` adds a stylesheet of web fonts to the page once and tells you whether it loaded. It is the
low-level half of `loadFont()`: `loadFont` works out the address from a family name, `loadFontSheet` takes a ready
address and does the adding and waiting. Use it when you already have the stylesheet URL.

## When to use

- You host the font stylesheet yourself (`/assets/fonts.css`) or built the address with `fontUrl()` and want it added
  without duplicates and with a result you can await.
- You want to wait until one particular face (a weight and style) is really usable before drawing.
- For a font by name, call **loadFont()**; it does the address work for you.

## How it works

The function keeps a map of addresses it has seen. The first time it gets a `url`, it creates
`<link rel="stylesheet" href="..." data-m-font>` in the document head and returns a promise that settles on the link's
`load` (`true`) or `error` (`false`). Later calls with the same address get the same promise, so two components that ask
for the same font add one `<link>`. On an error, the link is removed and the address is forgotten, so a retry can
succeed. Without a `document` (server rendering) it resolves `false` and adds nothing.

A loaded stylesheet only declares the font; the browser downloads the actual file when text uses it. If you pass `face`
(`{ family, weight?, italic?, text? }`), the function also calls `document.fonts.load()` for that face, with the
text you give (or "Aa"), and resolves only after the face has downloaded. That wait is best effort: if the font API
throws, the function still resolves `true` once the stylesheet is in, and the face arrives when it is first used.

## Parameters

- `url` - the stylesheet address.
- `face` - optional `{ family, weight?, italic?, text? }` to wait for one face. `weight` defaults to 400.

## Returns

`Promise<boolean>`: `true` when the stylesheet loaded, `false` when it failed or there is no document.

## Example

```ts
import { loadFontSheet, fontUrl } from "march/ui";

// Bring Inter 400 and 700 and wait for the bold face before drawing a measured label on a canvas.
const url = fontUrl("google", { family: "Inter", weights: [400, 700] });
if (url && (await loadFontSheet(url, { family: "Inter", weight: 700, text: "Total" }))) {
  ctx.font = '700 16px "Inter"';
  ctx.fillText("Total", 8, 24);
}
```

## Common mistakes

- Awaiting it and then assuming every weight of the family is ready: without `face` it only waits for the stylesheet,
  and with `face` only for that one weight and style.
- Adding the same `<link>` yourself as well: the function cannot know about links it did not add.
