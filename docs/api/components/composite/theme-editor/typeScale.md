`typeScale({ base, ratio })` computes the ten text sizes of a type setting in pixels: `2xs xs sm md lg xl 2xl 3xl 4xl
5xl`. `md` is the body size (`base`), and each other step is `base × ratio^k` with fixed exponents fitted so that the
default (base 14, ratio 1.2) gives the built-in scale. The editor's Typography tab shows it, and `draftTokens` writes it
as `--m-text-*` in rem.

## When to use

- Show or test the sizes a type setting produces: **typeScale**.
- The CSS tokens including leading and weights: **draftTokens**.

## How it works

Each size is `base × ratio^k`, rounded to two decimals and never smaller than 9 px (so `2xs` stays readable on a
small base). The exponents `k` are -1.32, -0.85, -0.41, 0, 0.73, 1.96, 2.96, 4.53, 6.28 and 7.98; they are not whole
numbers on purpose, to reproduce the built-in scale at 1.2 rather than a strict geometric one. With ratio 1 every step
equals `base` (but never below 9).

## Parameters

- `t` — an object with `base` (body size in px) and `ratio` (scale ratio); a whole `DraftType` works.

## Returns

An array of ten `{ name: string, px: number }`.

## Example

```ts
import { typeScale } from "march/components/composite/theme-editor";

const sizes = typeScale({ base: 16, ratio: 1.25 });
const md = sizes.find((s) => s.name === "md")!.px; // 16
console.log(sizes.map((s) => `${s.name}=${s.px}px`).join(" "));
```

## Common mistakes

- Expecting `lg` to be exactly `base × ratio`: the exponent for `lg` is 0.73, not 1.
- Using the pixel values as CSS directly when the design asks for rem; divide by 16 as `draftTokens` does.
