# ProductConfigurator

Build a product step by step. The steps — size, colour, trim, extras… — run in a Stepper (a liquid highlight, panels
that morph, Back / Next). A step is a choice of cards with their price ("+₺1.200" or "Included"), colour swatches, or
extras to switch on. Beside the steps the preview turns: a stage you drag around (or use the arrow keys on), slowly
spinning until touched, tinted with the chosen colour and stacking the pictures of the chosen options. March has no
3D model viewer yet, so a real 3D view comes through `preview(value, color)` (a canvas or WebGL view of yours). Under
the stage the summary lists every choice with its price, and the total glides to its new value. The last step's button
calls `onDone` with the configuration, the lines and the total: your hook to add to a cart or ask for a quote.

```tsx
import { ProductConfigurator } from "march/configure";

<ProductConfigurator bind:value={$config} onDone={(v, lines, total) => addToCart(v, total)} product={{
  name: "City bike", basePrice: 9800, currency: "TRY", steps: [
    { id: "frame", title: "Frame", options: [{ id: "s", label: "S" }, { id: "m", label: "M" }, { id: "l", label: "L", price: 300 }] },
    { id: "color", title: "Colour", kind: "color", options: [{ id: "o", label: "Orange", color: "brand-orange" }, { id: "b", label: "Blue", color: "brand-blue" }] },
    { id: "extras", title: "Extras", kind: "extras", options: [{ id: "basket", label: "Basket", price: 450 }, { id: "lights", label: "Lights", price: 620 }] },
  ] }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `product` | `{ name, basePrice, currency, image, steps: { id, title, kind, options: { id, label, price, color, image, hint }[] }[] }` | — | `kind`: choice (default), color, extras |
| `value` | `{ stepId: optionId \| optionId[] }` | each step's first option | `bind:value` |
| `step` | index | `0` | `bind:step` |
| `preview` | `(value, color) => node` | | your own (3D) view on the stage |
| `spin` | `boolean` | `true` | spins until dragged |
| `onDone` | `(value, lines, total) => void` | | the last step's button |
| `onPrice` | `(value, total) => void` | | |
| `labels` | `{ base, total, done, summary, included, turn }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | spin, morph, gliding total |
| `class` | | | |

Also exported: `defaultConfig(product)`, `priceConfig(product, value)`.

## Accessibility

The Stepper gives the steps, the Back / Next buttons and the panel name ("Step 2 of 3"). Cards are a radio group with
the price in their hint; colours are a radio group of named swatches; extras are labelled switches. The stage is a
slider named "Turn the preview" (← / → turn it); the total is a status. Reduced motion stops the spin.

## Composed of

Stepper (steps), ChoicePicker (cards), Swatch (colours), Toggle (extras), Picture (option pictures), Button.
