# CaptionSettings

The viewer's caption look: font, size, text color, box color and opacity, edge (outline, shadow, raised, depressed) and position, with a live preview over a picture. It saves the look per storage key (`march/captions/style`), and every CaptionOverlay and VideoPlayer that reads the same key changes at once.

```tsx
<CaptionSettings />                                            // the saved look every overlay reads
<CaptionSettings controls={["size", "color", "edge"]} preview="Merhaba!" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `storageKey` | `string` / `false` | `"m-captions"` | the overlays with the same key change at once; `false`: a local, unsaved value |
| `value` | `Signal<CaptionPrefs>` | | your own signal instead |
| `onChange` | `(prefs) => void` | | after every change |
| `controls` | `("font" \| "size" \| "color" \| "background" \| "opacity" \| "edge" \| "position")[]` | all | in this order |
| `preview` | `boolean` / text | `true` | a sample caption over a picture, live |
| `colors`, `backgrounds` | color lists | 6 text colors, 4 box colors | |
| `fonts` | names or `{ value, label }` | sans, serif, mono, rounded, casual | |
| `reset` | `boolean` / text | `true` | back to the defaults |
| `labels` | texts by key | translated | `title`, `font`, `size`, `color`, `background`, `opacity`, `edge`, `position`, `top`, `bottom`, `reset`, `sample`, font and edge names, a color's own name by its value |
| `class` | class value | | |

The look itself lives in `march/captions/style`: `captionPrefs(key)` (the saved signal), `captionVars(prefs)` (the `--m-cap-size`, `--m-cap-color`, `--m-cap-bg`, `--m-cap-edge`, `--m-cap-font` variables), `cleanPrefs(p)`, `edgeShadow(edge, color)`, `CAPTION_DEFAULTS`, `CAPTION_FONTS`; this module re-exports them.

## Accessibility

A labelled group of labelled controls: the sliders say their percent, the color swatches are pressed buttons named by color, font and edge are radio groups with a visual sample. The preview is decorative (hidden from readers). Reset is a plain button.

## Composed of

ChoicePicker, Segmented, Slider, Swatch, Button.
