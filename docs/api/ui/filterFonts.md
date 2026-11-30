`filterFonts(list, filter)` narrows a list of `FontFamily` objects by a search text, a category and a subset, and puts
the result in the order you ask for. It is the same function FontPicker uses for its own list, so you can build a
custom font browser that finds and sorts exactly like the built-in one.

## When to use

- You render your own font list (a dropdown, a grid of specimens) and want search, category and subset filtering.
- You want to show only some of a catalog, for example the serif families in Cyrillic, sorted by name.
- If you just want a ready-made font chooser, use **FontPicker**; it already has these filters in its interface.

## How it works

`filterFonts` is a pure function: it reads the arguments, returns a new array and never changes `list`. It keeps a
family only if every active filter accepts it:

- `category` - one of `FONT_CATEGORIES`. `"all"`, `null` or leaving it out means no category filter.
- `subset` - a script such as `"cyrillic"` or `"latin-ext"`; `"all"`, `null` or empty means no subset filter. A family
  whose `subsets` list is empty (a system font, where the subsets are not known) is never hidden by a subset.
- `query` - matched against the family name with accents and letter case folded, so `"ozgur"` finds "Özgür". A name
  that starts with the text is listed before names that only contain it. Leave it empty to keep everything.
- `sort` - `"popular"` (default) keeps the order of the list you gave, which for the Google catalog is most used first;
  `"name"` sorts alphabetically with `localeCompare`; `"newest"` puts the most recently added families first (those
  without an `added` day count as oldest). Sorting is applied to the "starts with" group and the "contains" group
  separately, so with a query the best matches always stay on top.

## Parameters

- `list` - the families to search, such as `await googleFonts()` or `SYSTEM_FONTS`.
- `filter` - an object `{ query?, category?, subset?, sort? }`, every key optional.

## Returns

A new `FontFamily[]`.

## Example

```tsx
import { googleFonts, filterFonts, type FontFamily } from "march/ui";

export function SerifFonts() {
  let $all: FontFamily[] = [];
  let $query = "";
  googleFonts().then((list) => ($all = list)); // the catalog arrives later: the view updates then

  return (
    <div>
      <input bind:value={$query} placeholder="Search serif fonts" />
      <ul>
        <For each={filterFonts($all, { query: $query, category: "serif", sort: "name" }).slice(0, 20)} key="family">
          {(f) => <li style={{ fontFamily: f().family }}>{f().family}</li>}
        </For>
      </ul>
    </div>
  );
}
```

## Common mistakes

- Expecting it to sort in place or to modify `list`: use the returned array.
- Passing `sort: "popular"` and expecting a popularity score: it only keeps the order you supplied. Sort your own list
  first if you need another "popular".
- Forgetting that `filterFonts` does not load fonts: the names in the example above are only drawn in their own type
  if the fonts are on the page (see `loadFont()`).
