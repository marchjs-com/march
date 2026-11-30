`contrastAudit(colors)` checks the readability of one mode of a draft (`draft.light` or `draft.dark`) against WCAG and
returns one `ContrastCheck` per color pair, each with the measured ratio, the required minimum, a pass flag and, when
it fails, a ready `fix`. The Colors tab of `ThemeEditor` shows it as its contrast summary.

## When to use

- Verify a theme before shipping it, in a test, or in your own theme tool: **contrastAudit**.
- Need only one number for two colors: `contrast(a, b)` from `march/theme`.
- Need a color nudged until it passes: `ensureContrast(fg, bg, min)` from `march/theme`.

## How it works

Ten fixed pairs are measured: `text` on `bg`, `surface` and `raised` (body text, 4.5:1), `muted` on `surface`
(secondary text, 4.5:1), `onSolid` on `solid` (text on filled buttons, 4.5:1), and `primary`, `success`, `warn`,
`danger` and `info` on `surface` (accent, focus ring and status indicators, 3:1 as WCAG 1.4.11 asks for non-text
elements). Colors are first normalised to `#rrggbb`; a value that cannot be parsed counts as ratio 1 and fails.

## Returns

An array of `ContrastCheck`:

- `id` — `"fg/bg"`, e.g. `"muted/surface"`.
- `fg`, `bg` — the two `ColorRole`s; `label` — what the pair is for (English text).
- `ratio` — the contrast, rounded to two decimals; `min` — the required ratio; `ok` — `ratio >= min`.
- `fix` — `null` when `ok`. Otherwise `{ key, color }`: the foreground moved toward black or white until it reaches
  `min`; if even that cannot reach it, the background is changed instead (`key` is then the bg role).

## Example

```ts
import { contrastAudit, presetDraft } from "march/components/composite/theme-editor";

const draft = presetDraft("minimal");
for (const mode of ["light", "dark"] as const) {
  for (const c of contrastAudit(draft[mode]).filter((x) => !x.ok)) {
    console.warn(`${mode}: ${c.label} is ${c.ratio}:1, needs ${c.min}:1`, c.fix);
  }
}
```

## Common mistakes

- Auditing the whole draft: pass one mode's colors, and audit both modes.
- Applying a `fix` blindly: it changes the one color you see in `fix.key`, which may be shared by other pairs.
