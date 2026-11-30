`draftTokens(draft, all?)` returns the extra design tokens a draft defines on top of the colors, as an object without
the `--m-` prefix (`{ "text-md": "0.875rem", "radius-1": "9px", … }`). It is the `tokens` field of the `ThemeDef`
that `draftToTheme` builds, and what `themeCss` turns into `--m-text-md`, `--m-radius-1` and so on.

## When to use

- Inspect or test what a draft changes beyond color: **draftTokens**.
- The finished theme definition: **draftToTheme**.
- The sizes alone: **typeScale**; the accent tones alone: **toneScale**.

## How it works

Groups, each written only when it differs from the built-in value (or always, with `all: true`):

- type: `text-2xs` … `text-5xl` (from `base` and `ratio`, in rem), `leading`, `leading-tight`, `weight-medium`,
  `weight-semibold`, `weight-bold`, `font-mono`.
- shape: `radius-1` … `radius-4` (base radius stepped by `spread`), `space-*` and, when the density is not normal,
  `control-h`, `control-h-sm`, `control-h-lg`; `shadow-1` … `shadow-4` (scaled by `shadow`, `none` at 0) and `border-w`.
- motion: `dur-fast`, `dur`, `dur-slow`, `ease`, `ease-out`, `ease-spring`.
- always: `primary-50` … `primary-900`, the tone scale of the light `primary`.

## Parameters

- `draft` — a `ThemeDraft`.
- `all` — `true` also writes the tokens equal to the built-in values. Default `false`.

## Returns

`Record<string, string>`.

## Example

```ts
import { draftFromColor, draftTokens } from "march/components/composite/theme-editor";

const d = draftFromColor("#0e7490");
d.type.base = 16;
d.shape.radius = 6;
const tokens = draftTokens(d);
console.log(tokens["text-md"], tokens["radius-1"]); // "1rem" and a px value
console.log("dur" in tokens); // false: motion is still the default
```

## Common mistakes

- Looking for the colors here: they live in `draft.light` / `draft.dark` (see `draftVars` for everything).
- Writing the result straight into CSS without the `--m-` prefix.
