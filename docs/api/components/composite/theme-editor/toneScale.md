`toneScale(color)` makes the familiar ten-step scale of a color: `50 100 200 300 400 500 600 700 800 900`, where `500`
is the color itself, the lower steps are tints toward white and the higher ones shades toward black. The Colors tab
shows it under the accent, and `draftTokens` writes it as `--m-primary-50` … `--m-primary-900`.

## When to use

- Hover, pressed, subtle-background and border tones from one brand color: **toneScale**.
- Sizes, not tones: **typeScale**.
- A full theme: **draftFromColor**.

## How it works

For each step the color is mixed with white (steps below 500: 92%, 84%, 68%, 50%, 26%) or black (steps above 500: 14%,
30%, 46%, 62%) and written as `#rrggbb`. Step 500 is the input normalised to `#rrggbb`. A color that cannot be parsed
comes back unchanged at every step. The scale is simple linear mixing in sRGB; it does not guarantee contrast, so
check text on a step with `contrastAudit` or `contrast`.

## Parameters

- `color` — any CSS color the color parser reads (hex, `rgb()`, `hsl()` …). Alpha is dropped.

## Returns

An array of ten `{ step: number, color: string }`, from 50 to 900.

## Example

```tsx
import { For } from "march";
import { toneScale } from "march/components/composite/theme-editor";

const tones = toneScale("#0e7490");

export const Tones = () => (
  <div style={{ display: "flex" }}>
    <For each={tones}>
      {(t) => <span style={{ background: t().color, inlineSize: "2.5rem", blockSize: "2.5rem" }} title={String(t().step)} />}
    </For>
  </div>
);
```

## Common mistakes

- Assuming step 500 equals the input string: it is normalised (`#0E7490` becomes `#0e7490`).
- Using the light tones for text on white: they are for fills; test them first.
