# RecipeCard

A recipe to cook from. The photo on top, the title, the total time and the tags; a serving scaler (− 4 servings +)
that rescales every amount and writes it the way a kitchen does (1½ cups, ¾ tsp); amounts as written, in metric or in
imperial (UnitPicker's exact conversions); ingredients to tick off while gathering them; steps to follow, the current
one lit, each step with minutes getting its own timer (a Countdown ring that starts on a press and calls
`onTimerEnd`). A "keep the screen on" button (WakeLockToggle) stops the phone from sleeping mid-recipe.

```tsx
import { RecipeCard } from "march/life";

<RecipeCard recipe={{ title: "Menemen", servings: 2, minutes: 20,
  ingredients: [{ amount: 4, name: "eggs" }, { amount: 2, name: "green peppers" }, { amount: 1, unit: "tbsp", name: "butter" }],
  steps: [{ text: "Soften the peppers in the butter.", minutes: 5 }, { text: "Add the tomatoes and cook down.", minutes: 8 }, { text: "Stir in the eggs." }] }} />
<RecipeCard recipe={r} bind:servings={$n} units="metric" bind:step={$step} onTimerEnd={(i) => notify(i)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `recipe` | `{ title, description, image, servings, minutes, tags, ingredients: { amount, unit, name, note }[], steps: { text, minutes }[] }` | — | `unit` is a UnitPicker id (`g`, `ml`, `cup`, `tbsp`…) or your own word |
| `servings` | `number` | the recipe's | `bind:servings` |
| `units` | `"written"` · `"metric"` · `"imperial"` | `"written"` | `bind:units` |
| `checked` | indexes | `[]` | ticked ingredients; `bind:checked` |
| `step` | index | `0` | the current step; `bind:step` |
| `onStep` | `(index) => void` | | a step became current |
| `awake` | `boolean` | `false` | keep the screen on; `bind:awake` |
| `wakeLock` / `unitSwitch` | `boolean` | `true` | the keep-awake button, the units switch |
| `onTimerEnd` | `(index) => void` | | a step's timer ended |
| `now` | `() => epoch ms` | `Date.now` | the timers' clock (a test) |
| `labels` | `{ servings(n), fewer, more, units, asWritten, metric, imperial, ingredients, steps, step(n), startTimer(min), stopTimer, timerDone, awake, minutes(n) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | amounts roll, the current step glides |
| `class` | | | |

Also exported: `formatQuantity(n, locale)` (1.5 → "1½") and `scaleIngredient(ingredient, factor, system)`.

## Accessibility

The card is an article named by its title, with Ingredients and Steps as named regions. The serving scaler is a named
group whose count is a polite live output; the buttons are named "Fewer servings" / "More servings". Ingredients are
checkboxes; steps are an ordered list where the current one has `aria-current="step"` and its number button says
"Step 3". Countdown speaks the time left; WakeLockToggle says why it cannot keep the screen on where the browser refuses.

## Composed of

Picture (photo), Badge (time, tags), WakeLockToggle (screen on), IconButton (scaler), Segmented (units), Checkbox
(ingredients), Button (step numbers, timers), Countdown (step timers).
