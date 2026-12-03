# VideoPlayer

A video with the March controls. The bar is made of the media controls (PlayButton, ±10 s, VolumeControl, TimeDisplay,
Seekbar with chapters, ranges, marks and sprite thumbnails, SpeedControl, a captions menu, a settings menu,
picture-in-picture, full screen); CaptionOverlay draws the captions. The chrome fades away while the video plays and
nothing moves, full screen takes the whole player (captions, overlays and panels stay), and the gestures are the ones
people know: double tap a side for ±10 s (a ripple and a "−10 s" bubble; more taps add up), swipe sideways to scrub with
a preview, hold for 2×, tap to show the chrome (touch) or to play (mouse). Every region is a slot, and a part drawn in a
slot finds the player with `usePlayer()` from march/av.

```tsx
<VideoPlayer src="/media/clip.webm" poster="/media/clip.jpg" title="Gün doğumu"
  tracks={[{ lang: "tr", label: "Türkçe", src: "/media/clip.tr.vtt", default: true }, { lang: "en", label: "English", src: "/media/clip.en.vtt" }]}
  chapters="/media/clip.chapters.vtt" thumbnails="/media/clip.thumbs.vtt" />
<VideoPlayer sources={[{ src: "/a-1080.webm", height: 1080 }, { src: "/a-480.webm", height: 480 }]} resume />
<VideoPlayer src={src} overlay={(p) => <SkipIntro player={p} />} controlsEnd={<OfflineButton url={src} />} panel={<Episodes />} onReady={(p) => …} />
```

## Props

| Prop | |
|---|---|
| `src` / `sources` / `item` / `player` | The video: a URL; qualities `{ src, type?, height?, label? }[]` (the first playable starts; the settings menu switches, keeping time and play state); a whole MediaItem (title, cover, chapters, tracks, thumbnails); or an existing MediaPlayer to play through (not disposed by the player). A YouTube / Vimeo `src` shows the safe embed (march/media-lib/embed, loaded on demand) or a link to it. HLS (`.m3u8`) and DASH (`.mpd`) play only where the browser plays them natively; elsewhere a message says so. |
| `poster` / `title` | Picture before it plays (default the item's cover); the title (region name, default `top`, lock screen). |
| `tracks` / `lang` / `bind:lang` / `onLangChange` | Caption languages `{ lang, label?, src \| track, default?, kind? }` (CaptionOverlay; default the item's tracks); the language shown (`null`: off; default the `default` track). File tracks are also native `<track>`s, shown in picture-in-picture. |
| `chapters` / `thumbnails` | Chapters, or a WebVTT chapters URL; preview tiles, or a WebVTT thumbnails URL (`sprite.jpg#xywh=…`, relative to the file), or `false`. |
| `ranges` / `marks` | Seekbar spans (intro, recap, credits) and marks (bookmarks, avatar comments). |
| `aspect` / `fit` | Box ratio (`"auto"`: the video's own, 16 / 9 until it is known); `contain` (default) or `cover`. |
| `autoplay` / `muted` / `loop` / `preload` / `crossOrigin` | The usual video options (`loop` is also in the settings menu). |
| `chrome` / `controls` | `chrome={false}` drops the bar (gestures, keys and slots stay); `controls`: `true`, `false` or a list of `play`, `skip`, `volume`, `time`, `seek`, `speed`, `captions`, `settings`, `pip`, `fullscreen`. Picture-in-picture and full screen hide where the browser has neither. |
| `idleMs` | Ms without movement before the chrome hides while playing (2500; `0` never). The root gets `m-vp-idle` and the cursor hides; the chrome stays while a menu is open, the Seekbar is dragged, the pointer is over the bar or the keyboard is in it. |
| `skip` / `gestures` / `holdRate` / `swipeRange` | Seconds for ±buttons, J / L and double tap (10); gestures `true`, `false` or a list of `tap`, `doubleTap`, `swipe`, `hold`; rate while holding (2); seconds a full-width swipe moves (the length, at most 120). |
| `keys` | The media keys (march/av/playback `mediaKeys`) while focus is inside: Space / K, ← → 5 s, J / L, ↑ ↓, M, F, `,` `.`, `<` `>`, 0–9, plus C for captions (`{ captions: "c" \| false }`); its options, or `false`. |
| `mediaSession` / `resume` | Lock screen and headset buttons (default on); start where it was left (`resumePosition`, `true` or its options). |
| `top` / `overlay` / `center` / `controlsStart` / `controlsEnd` / `download` / `panel` / `end` | Slots: a node or `(handle) => node` (see below). |
| `spinner` / `spinnerDelay` | The buffering indicator (`true` Spinner, `false`, or a node); shown after 300 ms of waiting. |
| `animations` / `motion` | Named animations `chrome`, `ripple`, `bubble`, `pill`, each `(el, { on, dir }) => …` or `false`; `motion={false}` (or reduced motion) turns them all off. |
| `labels` | Own texts: `region`, `controls`, `back`, `forward`, `rewound` ("−{0} s"), `forwarded`, `captions`, `captionsOff`, `captionStyle`, `settings`, `quality`, `audio`, `loop`, `pip`, `fullscreen`, `exitFullscreen`, `close`, `loading`, `hls`, `dash`, `embed`. |
| `onReady` / `onTimeUpdate` / `onEnded` / `onChapter` / `onCue` / `onControlsVisibleChange` / `onFullscreenChange` / `onPipChange` / `onError` | The handle once; the time (every frame while playing); the end; the chapter under the time; the cues shown; the chrome shown / hidden; full screen; picture-in-picture; an error text. |
| `class` | Extra classes on the root (other attributes go to the root too). The controls are drawn with `h(Comp)`, so `m:parts={{ Seekbar: { size: "md" }, PlayButton: { color: "brand-pink" } }}` reaches them. |

## Slots

| Slot | Where | Idle |
|---|---|---|
| `top` | Top bar over the picture (default: the title) | hides with the chrome |
| `overlay` | Above the picture and captions, below the chrome; the container lets clicks through, its children take them | stays; children with class `m-vp-hide-idle` hide |
| `center` | Replaces the big play button (`false`: none) | the big play shows while paused (and with the chrome on touch) |
| `controlsStart` | End of the bar's left group (after the time) | hides with the chrome |
| `controlsEnd` | Start of the bar's right group | hides with the chrome |
| `download` | Right group, before speed (an OfflineButton) | hides with the chrome |
| `panel` | A side panel at the inline end; a bottom sheet when the player is narrower than 560 px; stays in full screen | stays |
| `end` | Over the picture once the video ended (up next, replay) | — |

A part that calls `usePlayer()` must be given as a function (`overlay={() => <SkipIntro />}` or `(p) => …`): the
function runs inside the player, while a ready node (`overlay={<SkipIntro />}`) was built before the player existed.

## The handle (`onReady`, `usePlayer()`)

`VideoHandle` (march/av) is the MediaPlayer the video plays through (its prototype: `time()`, `duration()`, `playing()`,
`play()`, `seek()`, `skip()`, `setRate()`, `on()`…, `isMediaPlayer(handle)` is true) plus:

| Member | |
|---|---|
| `video`, `root` | The `<video>` and the player root. |
| `fullscreen()`, `idle()`, `pictureInPicture()`, `textTrack()`, `source()` | Reactive state: full screen, chrome hidden, picture-in-picture, the caption language (`null` off), the source index. |
| `enterFullscreen()`, `exitFullscreen()`, `toggleFullscreen()` | Full screen on the root (iOS: the video's own). |
| `pip(on?)` | Toggle picture-in-picture, or set it. |
| `wake()` | Show the chrome now. |
| `textTracks()`, `setTextTrack(id \| null)` | Caption languages `{ id, lang, label, kind }` (`id` is the language). |
| `audioTracks()`, `setAudioTrack(id)` | Audio tracks where the browser exposes them (empty / no-op elsewhere). |
| `sources()`, `setSource(i, { keepTime })` | Qualities; switching keeps the time and the play state (`keepTime: false` starts over). |

## Accessibility

- The root is a `region` named by `title` (or "Video player"); the bar is a `group` "Player controls". Every control is
  a labelled button or slider (the Seekbar speaks "1:23 of 4:05, Chapter"), toggles carry `aria-pressed`, menus are
  menus with radio items.
- Keys while focus is inside (a click on the picture focuses the player): Space / K, ← →, J / L, ↑ ↓, M, F, C, `,` `.`,
  `<` `>`, 0–9. A focused button or slider keeps the keys it uses itself. Focus rings show on the chrome; keyboard focus in
  the bar keeps it from hiding.
- Nothing needs hover or a gesture: every gesture has a button or a key (±10 s, speed, full screen).
- Ripples, bubbles and pills are visual (`aria-hidden`, no live region); errors are `role="alert"`. Captions are
  not announced (the video's own sound carries them).
- Right-to-left: the double-tap sides, the swipe direction and the Seekbar are mirrored.
- Reduced motion or `motion={false}`: no fades, ripples or pops.

## Composed of

PlayButton (bar and big play), Seekbar, TimeDisplay, VolumeControl, SpeedControl, CaptionOverlay, CaptionSettings (the
caption style sheet), IconButton, Menu (captions, settings), Spinner, Button (embed link); SafeEmbed (march/media-lib,
loaded for YouTube / Vimeo links); march/av/playback (`mediaKeys`, `mediaSession`, `resumePosition`); the swipe behavior
(tap, double tap, swipe, hold) and dismiss; the motion engine's `play()`.
