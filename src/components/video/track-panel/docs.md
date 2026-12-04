# TrackPanel

The audio and subtitles panel of a streaming player. Audio languages sit in one column (an entry can be the original,
an audio description, tagged "AD", or a commentary), subtitles in the other ("Off", then the languages; "SDH" for
subtitles for the deaf and hard of hearing, "Forced"). Under them, "Caption style": the size (S, M, L, XL), the text
colour (a row of swatches) and what sits behind the text (none, shadow, box, glass), with a sample caption line drawn in
the chosen style that pops on a change (motion engine).

The languages are remembered under `remember` (default `"m-track-panel"`, StorageManager's local area; `false`: not
remembered). The caption style is the viewer's caption look of march/captions (`captionPrefs`, key `captionKey`,
default `"m-captions"`): the same saved value CaptionOverlay, CaptionSettings and VideoPlayer use, so their captions
follow at once. `target` also gets the `--m-cap-*` variables (`captionVars`) for an overlay of your own:

```tsx
<VideoPlayer src={src} tracks={tracks} panel={(p) => (
  <TrackPanel audio={item.audio} subtitles={item.subtitles} inverse
    onAudio={(id) => p.setAudioTrack(id)} onSubtitle={(id) => p.setTextTrack(id)} />
)} />
```

```css
.my-captions { font-size: var(--m-cap-size); font-family: var(--m-cap-font); color: var(--m-cap-color);
  background: var(--m-cap-bg); text-shadow: var(--m-cap-edge); }
```

A given `audioValue`, `subtitleValue` or `captionStyle` wins over the remembered one.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `audio` | `{ id, label, lang, kind?: main · description · commentary, original? }[]` | — | the audio column |
| `subtitles` | `{ id, label, lang, sdh?, forced? }[]` | — | the subtitles column ("Off" added) |
| `audioValue` · `subtitleValue` | id (subtitle: null = Off) | remembered / first / Off | `onAudio(id, track)`, `onSubtitle(id, track)` |
| `captionStyle` | `Partial<CaptionPrefs>` (march/captions: `size`, `color`, `background`, `opacity`, `edge`, `font`) | the saved look | `onStyle(prefs)`; the size buttons are 0.8 · 1 · 1.25 · 1.6, the backgrounds presets of box and edge |
| `captionKey` | key or `false` | `"m-captions"` | the shared caption look (march/captions `captionPrefs`) |
| `remember` | key or `false` | `"m-track-panel"` | the languages in localStorage |
| `target` | element or accessor | — | also gets the `--m-cap-*` variables (`captionVars`) |
| `preview` | boolean | `true` | the sample caption line |
| `sections` | `{ audio, subtitles, style }` | all `true` | turn each section off |
| `colors` | `{ value, label }[]` | white, yellow, cyan, green, pink | the swatch row |
| `inverse` | boolean | `false` | light text on a dark player panel |
| `labels` | `{ audio, subtitles, off, style, size, color, background, sizes, backgrounds, ad, adSaid, sdh, sdhSaid, forced, commentary, original, sample }` | `t` texts | |
| `motion` | pop, `false` | pop | the sample's pop; reduced motion: none |
| `class` | class | — | parts: `m-tp-cols`, `m-tp-col`, `m-tp-audio`, `m-tp-subs`, `m-tp-tag`, `m-tp-style`, `m-tp-size`, `m-tp-swatches`, `m-tp-bg`, `m-tp-sample`, `m-tp-sample-text` |

## Accessibility

Each column is a section named by its heading, holding a radio group: ↑ ↓ Home End move and choose. Tags are short on
screen and said in full ("Audio description", "Subtitles for the deaf and hard of hearing"). Size and background are
segmented radio groups; the colours are a radio group of swatches named by their colour (← → move and choose, mirrored
in RTL). The sample is decorative (`aria-hidden`).
