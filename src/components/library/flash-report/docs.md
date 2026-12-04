# FlashReport

Checks a video or a canvas animation for flashes that can cause seizures in people with photosensitive epilepsy
(WCAG 2.3.1 general and red flash thresholds, 2.3.2 three flashes), with `march/media-tools/flash`, and stands in
front of a risky clip until the viewer chooses. A risk strip fills in green, amber and red while the analysis sweeps
through the clip; the peak flashes per second and where they happen; a live meter while it plays; a warning card that
explains the risk and offers "Play anyway" or "Show safe version" (slower, lower contrast). `media` gates any video
element: one not on the page yet is shown inside, one placed elsewhere keeps its place and is paused when it tries to
play.

```tsx
<FlashReport src={clipBlob} onReport={(r) => console.log(r.safe, r.maxPerSecond, r.segments)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | URL or `Blob` | — | a video to check and play (small player inside) |
| `media` | `HTMLVideoElement` | — | an element to check and gate (wins over `src`) |
| `frames` | `ImageData[]` | — | frames of a canvas animation to check, `fps` apart |
| `canvas` | `HTMLCanvasElement` | — | a canvas animation measured live while visible |
| `fps` | number | `30` | frames per second analysed |
| `size` | px | `160` | width frames are analysed at |
| `auto` | boolean | `true` | `false`: a "Check for flashes" button starts it |
| `warnBeforePlay` | boolean | `true` | stop a risky clip and ask first |
| `pauseOnDanger` | boolean | `false` | the live meter pauses the clip when it finds a danger |
| `live`, `timeline`, `hints` | boolean | `true` | live meter, risk strip, improvement hints |
| `card` | boolean or `(report, choose) => node` | `true` | the warning card, or your own |
| `motion` | `false` / `"none"` | — | the sweep jumps instead of gliding |
| `sweepMotion` | `(el, from, to, rtl) => …` or `false` | a 260 ms glide | the sweep's animation |
| `labels` | `{ title, checking, safe, caution, danger, explain, playAnyway, safeVersion, check, strip, live, peak, perSecond, failed }` | — | own texts |
| `onReport` / `onChoice` / `onLive` | callbacks | — | the report, `"play"` / `"safe"`, each live state |
| `class` | class value | — | on the root (`m-fr`) |

```tsx
<FlashReport media={videoElement} warnBeforePlay pauseOnDanger />           // gate a player already on the page
<FlashReport frames={recordedFrames} fps={60} timeline card={false} />       // a canvas animation, report only
<FlashReport canvas={canvasEl} live />                                       // live meter on a running animation
```

What counts (see `march/media-tools/flash`): a general flash is a pair of opposing changes in relative luminance of at
least 0.10 where the darker side is below 0.80, over more than 25 % of a 10° field (a third of the frame across and
down); a red flash is the same for saturated red; more than 3 in any second is a danger. More than 2, small flashes
over 3 per second, and high-contrast regular stripes are a caution. The safe version plays at
`safeAlternative(report).playbackRate` (at most 3 flashes per second) with lower contrast; it lowers the risk, the
content itself should change.

## Accessibility

The root is a labelled group. The status (checking, no risk, caution, risk with its peak) is a `status` region, read
when it changes. The strip is an image labelled with the same summary; the live meter has `role="meter"` with the
flashes per second as its value text. When a play is stopped, focus moves to the warning card's first button; the
card is an Alert with the explanation, the hints as a list and two buttons. The gated clip is blurred and dimmed under
the card, so nothing flashes while the viewer reads. The sweep glide follows reduced motion and `motion={false}`; the
live meter keeps measuring while motion is paused (it is a safety monitor).

## Composed of

Alert (warning card), Badge (status), Button (choices, start), Progress (analysis); the analysis and the live meter
from `march/media-tools/flash`, the sweep on the motion engine (`play`), the live meter on its clock (`onFrame`),
`whenVisible` for canvas animations.
