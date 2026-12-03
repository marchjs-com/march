# FilterStrip

Pick a look from live thumbnails of your own photo. Each thumbnail is the photo run through that look (`march/image`
`render`), drawn once, lazily, when it scrolls into view, and fades in. Hover or focus previews a look (`onPreview`:
the editor shows it live), a press or Enter picks it, and the ring glides to the picked one. Once a look is picked, a
strength slider (AdjustSlider) sets how much of it is applied. The looks are ordinary edit lists (`march/image/looks`),
so a picked look stays editable.

```tsx
import { FilterStrip } from "march/photo";
import { look } from "march/image/looks";
<FilterStrip source={raster} bind:value={$look} bind:strength={$amount} onPreview={(l) => $hover = l} />
<ImageView src={raster} ops={look($hover?.id ?? $look ?? "", $amount / 100)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | look id or `null` | `null` | `null`: Original |
| `looks` | `Look[]` | `LOOKS` | `{ id, label, ops }` |
| `source` | `Raster` | — | the photo of the thumbnails (a colour swatch without it) |
| `strength` / `bind:strength` | 0–100 | `100` | `onStrength(v)` on every change |
| `onPreview` | `(look \| null) => void` | — | hover / focus; `null` when it leaves |
| `thumbSize` | px | `72` | |
| `layout` | `"strip"`, `"grid"` | `"strip"` | |
| `slider` | boolean | `true` | the strength slider |
| `original` | boolean | `true` | the "Original" item first |
| `motion` | boolean | — | `false`: no glide, no fade |
| `labels` | `{ list, original, strength, looks: { [id]: name } }` | — | own texts |
| `readonly`, `disabled` | | | |
| `class` | class value | — | on the root (`m-fs`) |

Keys: arrows (and Home / End) move between thumbnails, Enter or Space picks.

## Accessibility

- The filters are a listbox (`aria-label` "Filters", or `labels.list`) of options with `aria-selected`; one option is the
  tab stop (the picked one, else the first).
- Arrow keys move between filters (Left / Right in the strip, all four in the grid), Home / End jump to the ends; focus
  previews a filter on the picture and Enter or a click picks it.
- The thumbnails are canvases hidden from screen readers; each option is named by its filter's name.
- `disabled` and `readonly` are reported (`aria-disabled`, `aria-readonly`); the strength slider is AdjustSlider, with
  its own name ("Strength") and value text.
