`decodeCatalog(fonts, subsets)` turns the compact text of March's built-in Google Fonts catalog into an array of
`FontFamily` objects. It is an internal building block that is exported so tools and tests can read the catalog; in app
code you almost never call it, you call `googleFonts()`, which loads the catalog and decodes it for you.

## When to use

- Normal app code: use **googleFonts()** (the decoded catalog, loaded once) or let **FontPicker** do it.
- You regenerate or inspect the catalog with `tools/gen-font-catalog.mjs` and want to check what a generated file
  contains: call `decodeCatalog(FONTS, SUBSETS)` with the two constants exported by `google-catalog.gen.ts`.

## How it works

The catalog has about 1,900 families, so it is stored as one string with one family per line, written as
`name|category|upright weights|italic weights|subsets|day added`. To keep the file small, most columns are codes: the
category is an index into `FONT_CATEGORIES`, weights are bit masks (one bit for each of 100 to 900) written in base 36,
`=` in the italic column means "the same weights as upright" and an empty one means "no italics", subsets are one-letter
(or `~` plus two letters) indexes into the second string, and the day added counts days since 2010-01-01 in base 36.
`decodeCatalog` splits the lines and expands every column, so each result has `family`, `category`, `source: "web"`,
`weights`, `italics`, `subsets` and `added`. The order of the lines is kept: the first family is the most used.

It is a pure function, with no side effects and no caching; decoding the whole catalog is fast but not free, which is
why `googleFonts()` keeps the result in a module-level promise.

## Parameters

- `fonts` - the catalog text, one family per line (the `FONTS` export of `google-catalog.gen.ts`).
- `subsets` - the space-separated subset names that the codes point at (the `SUBSETS` export).

## Returns

A `FontFamily[]`, most used first.

## Example

```ts
import { decodeCatalog } from "march/ui";

// Two made-up lines in the catalog format: Inter (weights 100..900 upright, same italics) and a single-weight face.
const families = decodeCatalog("Inter|0|e7|=|01|2u3\nPacifico|3|8||0|1a", "latin latin-ext");
console.log(families[0].family, families[0].category); // "Inter" "sans-serif"
console.log(families[1].category);                      // "handwriting"
```

## Common mistakes

- Calling it on every render: decode once (or just await `googleFonts()`).
- Writing the catalog format by hand for your own fonts: pass an array of `FontFamily` objects to FontPicker's
  `catalog` prop instead.
