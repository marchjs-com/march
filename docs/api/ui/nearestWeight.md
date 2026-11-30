`nearestWeight(font, want)` picks, from the weights a font family really has, the one closest to the weight you want.
Fonts do not have every weight: a family may offer only 400 and 700, so asking for 500 must land on something that
exists. This function does that choice, the same way FontPicker does when you change the weight and move to another
family.

## When to use

- You keep a "wanted" weight (400 for body text) and apply it to different families: `nearestWeight(font, 400)` gives
  the weight to load and to put in `font-weight`.
- You build your own weight chooser and want to preselect the closest available weight after a family change.
- If the font has the weight you want, you do not need it; it exists for the case where it might not.

## How it works

The function is pure. It starts with the first weight in `font.weights` and walks the list, replacing its guess whenever
a weight is strictly closer to `want` (by absolute difference). So an exact match always wins, and on a tie the weight
that appears first in the list wins, which for the sorted lists of March's catalog is the lighter one (asking for 500 from
`[400, 600]` gives 400). If `font.weights` is empty, it returns 400. Only `weights` (the upright weights) is read; italics
are a separate list on the family.

## Parameters

- `font` - anything with a `weights` array, such as a `FontFamily`.
- `want` - the weight you want, 100 to 900. Default 400.

## Returns

A weight number from `font.weights`, or 400 when the list is empty.

## Example

```ts
import { nearestWeight, type FontFamily } from "march/ui";

const display: Pick<FontFamily, "weights"> = { weights: [400, 700] };

nearestWeight(display);        // 400 (exact)
nearestWeight(display, 600);   // 700 (700 is 100 away, 400 is 200 away)
nearestWeight(display, 550);   // 700
nearestWeight({ weights: [] }, 300); // 400 (nothing to choose from)
```

## Common mistakes

- Using the result as the italic weight: italics have their own `font.italics` list; a family may have a weight
  upright but no italic of it.
- Passing a string weight ("bold"): it expects numbers.
