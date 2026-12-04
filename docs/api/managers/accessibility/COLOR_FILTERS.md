`COLOR_FILTERS` lists every colour filter the accessibility manager can lay over the whole page, in the order a picker
shows them: `"none"`, `"protanopia"`, `"deuteranopia"`, `"tritanopia"`, `"grayscale"` and `"contrast"`. It is the list
behind the `colorFilter` preference, so a settings screen can draw one choice per entry without writing the names again.

## When to use

- Your own picker for the colour filter (a select, chips, preview cards): map **`COLOR_FILTERS`** to its options.
- Checking a value that came from elsewhere (a URL, an old setting): `COLOR_FILTERS.includes(value)`.
- The ready-made panel already shows them: `<AccessibilityPanel />` (march/app) needs nothing from you.

## How it works

`a11y.set({ colorFilter })` writes the choice to `<html data-m-a11y-filter="…">`. `grayscale` and `contrast` are plain
CSS filters. The three colour-vision types load a small module the first time one is chosen: it adds one SVG colour
matrix per type to the page and the stylesheet points the root's `filter` at it. By default the matrices *correct*
(they move the differences a type cannot see into ones it can: daltonizing); `configureA11y({ filterMode: "simulate" })`
shows the page as that type sees it instead, for designers checking their colours. A value not in the list is ignored
and the preference keeps its previous value.

## Value

`readonly ColorFilter[]` — `["none", "protanopia", "deuteranopia", "tritanopia", "grayscale", "contrast"]`.

## Example

```tsx
import { a11y, COLOR_FILTERS } from "march/managers/accessibility";
import { Segmented } from "march/ui";
import { t } from "march/i18n";

const names = { none: t`Off`, protanopia: t`Red-blind`, deuteranopia: t`Green-blind`, tritanopia: t`Blue-blind`, grayscale: t`Grey`, contrast: t`More contrast` };

function ColorFilterPicker() {
  return <Segmented options={COLOR_FILTERS.map((f) => ({ value: f, label: names[f] }))}
    value={a11y.prefs().colorFilter} onChange={(f) => a11y.set({ colorFilter: f })} />;
}
```

## Common mistakes

- Applying a filter to one element yourself: the manager filters the page root, so fixed layers (dialogs, toasts) are
  filtered too; a filter on an inner element would leave them out.
- Expecting "simulate" by default: the default mode helps people with that colour vision; simulation is for checking.
