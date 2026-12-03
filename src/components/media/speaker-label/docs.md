# SpeakerLabel

Who is speaking, written the same way in captions, transcripts and lyrics duets: a colored name chip, an SDH "[NAME]" label, or a colored name. The color comes from the name, so a speaker keeps one color across every view, unless you give a theme color.

```tsx
<SpeakerLabel name="Mert" />
<SpeakerLabel name="Ece" variant="label" lang="tr" />     // [ECE]
<SpeakerLabel name="Ayşe" variant="text" color="brand-pink" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `name` | `string` / accessor | | required |
| `variant` | `chip` `label` `text` | `chip` | a pill, "[NAME]", or a colored name |
| `color` | theme color | from the name (`cat-1` … `cat-8`) | `speakerColor(name, color)` gives the same token for an Avatar |
| `lang` | `string` | | capitals of "label" (Turkish i → İ) |
| `class` | class value | | |

`speakerSlot(name)` is the 1–8 slot behind the color.

## Accessibility

Plain text: the name is read as written ("label" reads the capitals). The chip's white text sits on the category colors, which keep contrast in light and dark themes. Sizes are in em, so it follows the text around it.

## Composed of

Nothing: a minimal part used by CaptionOverlay and TranscriptView.
