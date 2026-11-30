`googleFonts()` returns a promise of March's built-in catalog of Google Fonts: about 1,900 open-licensed families, most
used first, each as a `FontFamily` (name, category, weights, italics, subsets, the day it was added). It is the data
behind FontPicker's "Google Fonts" group, available to your own code so you can build a list, a search or a random
"pick a font" button without a network request for the list.

## When to use

- You build your own font browser, a theme editor or a preview and need the list of families.
- You want to check that a name from a saved setting is a real family, or look up its weights before loading it.
- You only need a chooser: use **FontPicker**, which loads this catalog when it first opens.
- You need a different catalog (your own brand fonts): pass your own `FontFamily[]` to FontPicker's `catalog` prop.

## How it works

The catalog is stored as one compact text in its own lazy module (`google-catalog.gen.ts`), so apps that never call
`googleFonts()` do not download it. The first call starts the import, decodes the text with `decodeCatalog()` and keeps
the resulting promise; every later call returns the same promise and the same array, so call it freely and do not
mutate the result. It needs no network access: the list is part of March; only loading the actual font files
(`loadFont()`) talks to a font server. The catalog file is generated from Google's public font metadata, so new families
appear when March regenerates it, not live.

Every entry has `source: "web"`, which tells FontPicker and `loadFont()` that it must be loaded before it can be used
(unlike the system fonts, which are already on the device).

## Returns

A `Promise<FontFamily[]>`. If the lazy module cannot be loaded (offline in a cached app, a blocked chunk), the promise
rejects and a later call does not retry it; FontPicker shows a "try again" message in that case.

## Example

```tsx
import { googleFonts, filterFonts, loadFont, fontStack, type FontFamily } from "march/ui";

export function MonoShowcase() {
  let $mono: FontFamily[] = [];

  googleFonts().then(async (all) => {
    // The ten most used monospace families, then load them so each name is drawn in its own type.
    const top = filterFonts(all, { category: "monospace" }).slice(0, 10);
    await Promise.all(top.map((f) => loadFont(f, { weights: [400], text: f.family })));
    $mono = top;
  });

  return (
    <ul>
      <For each={$mono} key="family">
        {(f) => <li style={{ fontFamily: fontStack(f()) }}>{f().family}</li>}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Forgetting it is asynchronous: `googleFonts()` is a promise, not an array. Await it or use `.then`.
- Changing the returned array (sorting it in place): everyone shares it. Copy it, or use `filterFonts()`, which returns
  a new array.
- Assuming a listed family is already usable: the catalog only describes fonts; load one with `loadFont()` first.
