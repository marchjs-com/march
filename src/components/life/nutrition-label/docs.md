# NutritionLabel

What a portion holds, in three looks:

- **label**: the boxed facts panel with thick and thin rules, each amount and its share of the daily reference;
- **traffic**: front-of-pack badges for energy, fat, saturates, sugars and salt, each low / medium / high in green,
  amber or red (by the per-100 g limits) and in words;
- **bars**: every nutrient a Progress bar filling to its share of the reference intake.

Per serving or per 100 g (a switch, when the serving's grams are known); EU reference intakes or US daily values. A
recipe page, a menu, a shop's product page.

```tsx
import { NutritionLabel } from "march/life";

<NutritionLabel nutrients={{ energy: 320, fat: 12, saturates: 4, carbs: 38, sugars: 6, fiber: 5, protein: 14, salt: 1.2 }}
  serving="1 bowl (250 g)" servingGrams={250} servings={2} />
<NutritionLabel variant="traffic" nutrients={n} servingGrams={30} />
<NutritionLabel variant="bars" reference="us" nutrients={n} extra={[{ label: "Iron", amount: 3, unit: "mg", reference: 18 }]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `nutrients` | `{ energy, fat, saturates, carbs, sugars, fiber, protein, salt }` | — | one serving: kcal, the rest in grams; missing rows are left out |
| `serving` | `string` | | "1 bowl (250 g)" |
| `servingGrams` | `number` | | enables per 100 g and traffic colours by weight |
| `servings` | `number` | | servings in the package |
| `per` | `"serving"` · `"100g"` | `"serving"` | `bind:per` |
| `variant` | `"label"` · `"traffic"` · `"bars"` | `"label"` | |
| `reference` | `"eu"` · `"us"` | `"eu"` | reference intakes or daily values |
| `extra` | `{ label, amount, unit, reference }[]` | | vitamins, minerals |
| `labels` | `{ title, perServing, per100, serving(size), servings(n), energy, fat, saturates, carbs, sugars, fiber, protein, salt, reference, low, medium, high, footnote }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | bars fill, numbers settle |
| `class` | | | |

Also exported: `nutrientLevel(key, per100g)`, `NUTRIENT_REFERENCES`.

## Accessibility

The panel is a named region; the label look is a table (row headers with the nutrient and amount, a cell with the
share). Traffic badges say their level in words ("High"), never colour alone. Bars are progressbars named with the
nutrient and amount. The per-serving switch is a named radio group.

## Composed of

Progress (bars), Segmented (per serving / per 100 g).
