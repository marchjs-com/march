`FONT_CATEGORIES` is the list of the five kinds of typeface March's font tools know, in the order the FontPicker shows
them: `"sans-serif"`, `"serif"`, `"display"`, `"handwriting"` and `"monospace"`. It is a plain read-only array of
`FontCategory` strings, not a component.

## When to use

- You build your own font list or filter bar and want the same categories, in the same order, as FontPicker (a row of
  chips, a select, a legend).
- You validate a category that came from outside (a saved setting, a URL) with `FONT_CATEGORIES.includes(value)`.
- You only want to limit FontPicker to some categories: you do not need this array, pass the ones you want to its
  `categories` prop (`categories={["serif", "monospace"]}`).

## How it works

The array is a constant: it never changes and is not reactive. The position of a name in the array is also how the
built-in Google Fonts catalog stores the category of each family (the catalog text keeps an index, and
`decodeCatalog()` turns it back into the name), so the order is part of the data format; do not reorder or copy-edit it.
`FontCategory` is the union of these five strings. The category decides the generic fallback that `fontStack()` appends
to a web font's name: `sans-serif` and `display` fall back to `sans-serif`, `serif` to `serif`, `handwriting` to
`cursive` and `monospace` to `monospace`.

## Example

```tsx
import { FONT_CATEGORIES, SYSTEM_FONTS, filterFonts, type FontCategory } from "march/ui";

// A tiny category switcher over the fonts every device has.
export function Categories() {
  let $category: FontCategory | "all" = "all";
  return (
    <div>
      <button on:click={() => ($category = "all")}>All</button>
      <For each={FONT_CATEGORIES}>
        {(c) => <button on:click={() => ($category = c())}>{c()}</button>}
      </For>
      <p>{filterFonts(SYSTEM_FONTS, { category: $category }).length} families</p>
    </div>
  );
}
```

## Common mistakes

- Treating it as an open list and pushing your own category into it: the type allows only these five values, and
  `filterFonts()` compares categories by exact string.
- Using it to restrict FontPicker: pass `categories` instead; the array is only the full set.
