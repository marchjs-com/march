# QualityCompare

Is the copy as good as the original? Give an original `a` and a copy `b` (images, videos or sounds) and QualityCompare
scores them with `march/media-tools/quality`: PSNR and SSIM for pictures and video frames, SNR and spectral distance
for sound, each turned into a verdict (identical, excellent, good, visible difference, poor) on a meter whose needle
glides in. Look at the pair four ways: a split slider, side by side, a heat map of where B differs (SSIM per 8×8
window) and a flicker that swaps them in place. Videos get an SSIM-per-frame line and a jump to the worst frame;
sounds get A / B buttons that switch at the same moment and play both at the same loudness. When B is the smaller
file, a banner says what it costs: "Same quality, 40% smaller".

```tsx
<QualityCompare a={originalBlob} b={compressedBlob} onResult={(r) => console.log(r.ssim, r.suggestion?.text)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `a`, `b` | URL or `Blob` | — | original and copy (URLs: same origin, `data:` or `blob:`) |
| `kind` | `"auto"` · `"image"` · `"video"` · `"audio"` | `"auto"` | from the Blob type or the URL's extension |
| `sizeA`, `sizeB` | bytes | Blob sizes | for the size advice |
| `view` / `bind:view` | `"split"` · `"side"` · `"diff"` · `"flicker"` | `"split"` | `onViewChange` |
| `views` | list or `false` | all four | the view switch |
| `scores`, `meter`, `chart` | boolean | `true` | score panel, meter, video SSIM line |
| `suggestion` | boolean or `(s, result) => node` | `true` | the "same quality, 40% smaller" banner |
| `samples` | number | `12` | video frames compared |
| `size` | px | `480` (video `320`) | width the pictures are compared at |
| `heatFloor` | 0–1 | `0.6` | SSIM drawn fully red in the heat map |
| `flickerMs` | ms | `600` | how long each side stays in the flicker view |
| `levelMatch` | boolean | `true` | audio: same loudness for A and B |
| `motion` | `false` / `"none"` | — | no needle glide, no automatic flicker |
| `needleMotion` | `(el, from, to, rtl) => …` or `false` | a 900 ms glide | the needle's animation |
| `labels` | `{ a, b, views, split, side, diff, flicker, swap, scores, meter, analyzing, failed, chart, worst, play, pause, listen, diffLegend, verdicts }` | — | own texts |
| `onResult` | `(r: QualityResult) => void` | — | scores, verdict, sizes and suggestion |
| `class` | class value | — | on the root (`m-qc`) |

```tsx
<QualityCompare a="/clip.webm" b={reencoded} kind="video" samples={24} views={["split", "diff"]} />
<QualityCompare a={wav} b={opus} labels={{ a: "WAV", b: "Opus 64k" }} />                  // A / B listening
<QualityCompare a={png} b={webp} view="diff" heatFloor={0.8} suggestion={(s) => <b>{s.text}</b>} />
```

Thresholds (`VERDICT_THRESHOLDS` in `march/media-tools/quality`): SSIM ≥ 0.995 identical, ≥ 0.98 excellent, ≥ 0.95
good, ≥ 0.88 visible difference, below poor; PSNR 50 / 40 / 35 / 28 dB; audio SNR 60 / 40 / 30 / 20 dB.

## Accessibility

The root is a labelled group. The view switch and the A / B switch are Segmented radio groups (arrow keys). The flicker
stage is a button (Enter / Space swaps A and B, `aria-pressed` says which one shows, a live badge names it). The
verdict sits in a `status` region, so it is read when the comparison ends; the meter is an image labelled with the
verdict, the SSIM line is a Sparkline with a spoken summary. The automatic flicker and the needle's glide stop with
reduced motion or `motion={false}`; the flicker swaps at most twice a second (well under any flash threshold).

## Composed of

BeforeAfter (split view), Segmented (views, A / B), Picture (images), Badge (verdict, side labels), Sparkline (SSIM per
frame), Button (play, worst frame), Alert (size advice), Progress (video analysis); scores from
`march/media-tools/quality`, the needle on the motion engine (`play`).
