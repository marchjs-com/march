# PaletteBuilder

Build a colour palette from one base colour. A harmony gives the colours (computed in OKLCH on the motion engine's
OKLab maths, out-of-gamut chroma reduced instead of clipped); Shuffle draws new ones while locked colours stay; a chosen
colour is edited with ColorPicker or ColorInput; a contrast matrix grades the palette against text colours; the palette
exports as CSS custom properties, JSON or March theme tokens.

```tsx
<PaletteBuilder bind:value={$colors} base="#f2801f" mode="triadic" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` / `onChange` | `string[]` | generated | the palette, `"#rrggbb"` colours; a given value is shown as it is until the base or harmony changes |
| `base`, `onBaseChange` | CSS colour | first colour, else orange | the harmony starts from it; editing the first colour or Shuffle changes it |
| `mode`, `onModeChange` | `"analogous"` · `"complementary"` · `"triadic"` · `"split"` · `"tetradic"` · `"monochrome"` · `"shades"` | `"analogous"` | |
| `modes` | `boolean` / `Harmony[]` | `true` | the harmony switcher (a ChoicePicker): every harmony, some, or none |
| `count` | `number` | `5` | 2–12 colours |
| `locked`, `onLockChange` | `number[]` | `[]` | locked indexes: Shuffle keeps them; editing a colour locks it |
| `shuffle` | `boolean` | `true` | the Shuffle button |
| `random` | `() => number` | `Math.random` | a seeded source makes Shuffle repeatable |
| `editor` | `"picker"` · `"input"` · `false` | `"picker"` | clicking a swatch edits it: ColorPicker (loaded on first use) or ColorInput |
| `contrast` | `boolean` · `"palette"` | `true` | the matrix: palette × `textColors`, or every pair of the palette |
| `textColors` | `string[]` | white, near-black | columns of the matrix |
| `export`, `formats` | `boolean`, `("css" \| "json" \| "tokens")[]` | all | the export panel and its formats |
| `prefix`, `names` | `string`, `string[]` | `"palette"`, `1…n` | exported names: `--palette-1`, or `--brand-primary` with `prefix="brand" names={["primary", …]}` |
| `hex` | `boolean` | `true` | the code written on each swatch |
| `motion` | `"pop"` · `"fade"` · `"flip"` · `"none"` · `false` · `(el, i, from, to) => void` | `"pop"` | how a changed swatch shows its new colour |
| `icons` | `{ lock, unlock, shuffle }` | built-in glyphs | |
| `labels` | `PaletteBuilderLabels` | translated texts | every text, the harmony and format names too |
| `disabled`, `readonly`, `class`, `aria-label` | | | |

The pure maths is exported too: `harmonyColors(base, mode, count, jitter?)`, `oklchOf`, `fromOklch`, `colorToHex`, `contrastRatio`, `contrastGrade`,
`readableOn`, `exportPalette(colors, format, prefix?, names?)`, `HARMONIES`.

```tsx
<PaletteBuilder mode="shades" count={9} prefix="brand" names={["50", "100", "200", "300", "400", "500", "600", "700", "800"]} formats={["css"]} />
<PaletteBuilder contrast="palette" editor="input" motion="flip" random={seeded(42)} />
```

The `tokens` export is a fragment of a theme's colours: `defineTheme({ …, light: { …, ...tokens } })` gives every
colour `--m-<name>`, its soft tint, its text shade and the text colour on it.

## Animation

A changed swatch cross-fades from its old colour (a layer above it fades out: opacity only) and pops (`transform`), in
a short stagger from the start; `"flip"` turns it instead. Dragging in the editor changes colours without animation.
Everything runs on the motion engine (`play()`), so global speed, pause and reduced motion apply; `motion={false}`
turns it off, a function replaces it.

## Accessibility

The strip is one Tab stop; arrow keys, Home and End move between swatches (mirrored in RTL). Each swatch is a button
named "Colour 2: #3a7bd5, locked" that opens the editor (`aria-pressed`); the lock is a toggle button. The matrix is a
real table with row and column headers, its ratio as text and the WCAG grade (AAA ≥ 7, AA ≥ 4.5, AA large ≥ 3) as a
Badge. The export is a focusable code block with a Copy button.

## Composed of

Swatch, ChoicePicker, Segmented, Button, IconButton, CopyButton, Badge, Spinner, SectionLabel, ColorInput, ColorPicker
(lazily imported). Colour maths: motion/engine/color.ts (OKLab) and theme/contrast.ts (WCAG).
