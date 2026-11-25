# ImageHistogram

The tones of a picture, the way photo editors show them: the red, green and blue channels blended (screen on a dark
ground, multiply on a light one), the luminance as a line over them, or one row per channel. Give it a march/image
`Raster`, its `histogram()` or an `ImageData`: the bins are counted once per source (throttled while the source
changes fast, e.g. while a slider moves) and morph to their new shape on the motion engine. Two warning buttons at the
ends light up when shadows or highlights clip; pressing one asks the editor to show the clipped pixels.

```tsx
<ImageHistogram source={$preview} mode="overlay" onClip={(side, on) => side === "high" ? $showHighs = on : $showLows = on} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `Raster \| Histogram \| ImageData` | — | the picture |
| `mode` | `"overlay" \| "rgb" \| "luma" \| "channels"` | `"overlay"` | RGB + luminance line, RGB only, luminance only, one row per channel |
| `clipping` | boolean | `true` | the two clipping buttons |
| `clip` | `{ low?, high? }` | — | which clip overlays are on (pressed) |
| `onClip` | `(side: "low" \| "high", on: boolean) => void` | — | a clipping button was pressed |
| `threshold` | number (0–1) | `0.001` | share of pixels from which an end counts as clipped |
| `height` | number (px) | `96` (`132` for channels) | |
| `smooth` | boolean | `true` | soften neighbouring bins |
| `label` | string | "Histogram" | accessible name; the spoken summary follows it |
| `motion` | boolean | `true` | bins morph; reduced motion is respected |
| `labels` | `{ clipLow, clipHigh, summary(s) }` | — | own texts |
| `aria-label`, `class` | | | |

The canvas reads its colours from CSS variables (theme tokens): `--m-ih-r`, `--m-ih-g`, `--m-ih-b`, `--m-ih-l`.

Helpers: `histogramOf(source)`, `summarizeHistogram(histogram)` → `{ shadows, midtones, highlights, clipLow, clipHigh, empty }`.

## Accessibility

The plot is an image whose name is a spoken summary: "Histogram: mostly midtones; 2% highlights clipped". The
clipping warnings are toggle buttons (`aria-pressed`) named with their share ("Show clipped highlights (2%)"). Tones
run dark → light from left to right in every writing direction.

## Composed of

IconButton (the clipping warnings); `histogram()` from march/image; `animateValue` (motion engine) for the morph.
