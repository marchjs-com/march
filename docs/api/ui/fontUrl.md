`fontUrl(source, request)` builds the address of the stylesheet that brings a web font to the page, in the `/css2`
format of Google Fonts. It does not fetch anything: it only returns the string. `loadFont()` and FontPicker call it
for you; use it directly when you want to put the address in your own `<link>` (server-rendered pages, a preload) or
need to see what a font source will be asked for.

## When to use

- You render the `<link rel="stylesheet">` yourself (for example on the server) and need the right address.
- You wrote a proxy or mirror of the font service and want to check the URLs it will receive.
- To make a font work in the browser, call **loadFont()** instead; it builds this address and adds the stylesheet.

## How it works

The `source` decides the base address. `"google"` (or leaving it undefined) means `https://fonts.googleapis.com`; any
other string is your own server and must answer the same `/css2?family=...` requests (a trailing slash is removed, so
`"/fonts/"` and `"/fonts"` are the same); `false` means "never load" and returns `null`; a function receives the
request and returns the full address itself (`null` or `undefined` becomes `null`).

For a string source, the request is written as family, weights and display mode. Weights are sorted and duplicates
removed. With only upright weights it asks for `wght@400;700`; with italics it switches to the paired form
`ital,wght@0,400;0,700;1,400`. With no weights at all it asks for 400. The family name is URL-encoded with `+` for
spaces. Every address ends with `display=swap`, so text shows in the fallback font and swaps when the font arrives.
When `text` is given, `&text=...` is added with the unique letters of that text, sorted: the service then sends a tiny
file with only those glyphs, which is what FontPicker uses for its name previews.

## Parameters

- `source` - a FontSource: `"google"`, an address, a function, `false` or `undefined`.
- `request` - `{ family, weights, italics?, text? }`.

## Returns

The stylesheet address as a string, or `null` when there is nothing to load.

## Example

```ts
import { fontUrl } from "march/ui";

fontUrl("google", { family: "Open Sans", weights: [400, 700] });
// https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap

fontUrl("/fonts", { family: "Inter", weights: [400], italics: [400], text: "Aa" });
// /fonts/css2?family=Inter:ital,wght@0,400;1,400&display=swap&text=Aa

fontUrl(false, { family: "Inter", weights: [400] }); // null
```

## Common mistakes

- Expecting it to check that the family exists: a wrong name gives a valid-looking address that fails when fetched.
- Passing a system font: there is nothing to load for it; `loadFont()` skips system fonts before it gets here.
