`SYSTEM_FONTS` is a ready-made list of sixteen typefaces that exist on almost every device (System UI, Arial, Georgia,
Courier New, Impact...), each described as a `FontFamily` with a CSS stack. Because they are already installed, using
them needs no download, no request to a font server and no waiting. FontPicker shows them in its "System" group by
default.

## When to use

- You want font choices that load instantly and never leave the device (privacy-sensitive pages, offline apps).
- You build your own list and want sensible defaults: `filterFonts(SYSTEM_FONTS, { category: "serif" })`.
- You want to offer a few extra families in FontPicker: pass `system={[...SYSTEM_FONTS, myBrandFont]}` (give your own
  entry `source: "system"` and a `stack`).
- To list web fonts too, add **googleFonts()**.

## How it works

It is a constant read-only array. Each entry has `source: "system"`, a `category`, the `weights` the family usually
offers (400 and 700 for most, five weights for "System UI", only 400 for Impact and Brush Script), the same list for
`italics` and an empty `subsets` (not known, so a subset filter never hides them). The `stack` is the important part:
each is a list of names to try in order, so a device without the first still shows a close relative. "Helvetica" lists
`"Helvetica Neue", Helvetica, Arial, sans-serif`, "Rounded" tries `ui-rounded` and the Apple and Windows rounded faces
before falling back to the system UI. Some entries are named after the idea rather than a single font ("System UI",
"System Mono", "Rounded", "Comic Sans" which also lists Chalkboard SE). Apply an entry with `fontStack(entry)`, which
returns its `stack`.

Because the list is a guess about what is installed, a device can render a different font than the name suggests, which
is the point of a stack. If you need the real list of the visitor's installed fonts, FontPicker offers it (the
`deviceFonts` prop), where the browser allows it and the visitor agrees.

## Example

```tsx
import { FontPicker, SYSTEM_FONTS, fontStack } from "march/ui";

export function Settings() {
  let $font = "Georgia";
  // Only device fonts: no catalog, no font requests.
  return (
    <div style={{ fontFamily: fontStack(SYSTEM_FONTS.find((f) => f.family === $font)!) }}>
      <FontPicker bind:value={$font} system={SYSTEM_FONTS} catalog={false} source={false} />
      <p>The quick brown fox jumps over the lazy dog.</p>
    </div>
  );
}
```

## Common mistakes

- Mutating the array: it is shared by every picker; copy it (`[...SYSTEM_FONTS]`) before adding entries.
- Treating a name as a guarantee: "Garamond" may fall back to Baskerville or the generic serif on a given device.
- Putting your own brand font in `SYSTEM_FONTS`-style entries without loading it: `source: "system"` means "do not load
  anything", so the font must already be on the page.
