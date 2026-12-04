# CodecSupport

What this device can do with each codec, as a matrix: rows are codecs (H.264 Baseline / Main / High, HEVC, VP8, VP9,
AV1, Opus, AAC, MP3, FLAC), columns play / decode / encode / record. Each cell is a dot (green: yes, amber: "maybe",
grey: no) with a ⚡ mark when hardware does it. A ribbon names the best codec for this device (`pickCodec`), a picker
filters video / audio and a button copies the report as text. The probe (`codecSupport()` from
`march/media-tools/codecs`) is cached; the dots blink while it runs and pop in on the motion engine when it answers.

```tsx
<CodecSupport />
<CodecSupport filter="video" best="record" prefer={["h264"]} columns={["play", "record"]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `report` | `CodecReport` or its promise | — | a ready report instead of probing |
| `env` | `CodecEnv` | the browser's APIs | fakes in tests |
| `filter` | `"all"`, `"video"`, `"audio"` | `"all"` | codecs listed first |
| `picker` | boolean | `true` | the video / audio picker |
| `columns` | `("play" \| "decode" \| "encode" \| "record")[]` | all four | order too |
| `codecs` | codec ids | all | `["h264-high", "vp9", "opus"]` |
| `best` | `"encode"`, `"record"`, `"play"` or `false` | `"encode"` | the ribbon's job |
| `prefer` | string[] | — | codecs the ribbon tries first (`["h264"]` for compatibility) |
| `copy` | boolean | `true` | copy-report button |
| `refresh` | boolean | `true` | probe-again button |
| `codecStrings` | boolean | `true` | `avc1.640028` under each name |
| `hardwareMark` | `true`, `false` or a node | ⚡ badge | |
| `motion` | `false`, `"none"` or `(el, index) => void` | pop in, staggered | your own entrance per cell |
| `onReport` | `(report) => void` | — | each new report |
| `labels` | `{ title, codec, play, decode, encode, record, all, video, audio, yes, no, maybe, checking, hardware, best, bestVideo, bestAudio, none, copy, copied, refresh, filter }` | built-in texts | |
| `class` | class | — | |

## Accessibility

A `role="group"` named "Codec support" holding a real table (caption, column and row headers). Every dot is an image
with a spoken answer ("Yes, hardware", "No"); the ⚡ badge is named "hardware". The ribbon is a `role="status"`, so the
best codec is read when the probe answers; the group is `aria-busy` while it runs. The picker, refresh and copy buttons
are keyboard controls with names.

## Composed of

StatusDot (each answer), Badge (⚡ hardware, "Best"), ChoicePicker (video / audio filter), CopyButton (report),
IconButton (probe again); `codecSupport`, `pickCodec`, `codecReportText` from `march/media-tools/codecs`.
