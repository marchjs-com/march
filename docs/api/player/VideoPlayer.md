`VideoPlayer` is a video with the March controls. The bar is made of the media controls (`PlayButton`, plus or minus 10 seconds, `VolumeControl`, `TimeDisplay`, `Seekbar` with chapters, ranges, marks and sprite thumbnails, `SpeedControl`, a captions menu, a settings menu, picture-in-picture and full screen), and `CaptionOverlay` draws the captions.

## When to use

- Any video on a page that needs captions, chapters, quality choices or picture-in-picture.
- A video with your own overlays and side panels (skip intro, episodes).
- Audio only: use `AudioPlayer`. A bare `<video>` is not recommended: use `Media` for that.

## How it works

The chrome fades away while the video plays and nothing moves; full screen takes the whole player (captions, overlays and panels stay). Gestures are the ones people know: double tap a side for plus or minus 10 seconds (a ripple and a bubble; more taps add up), swipe sideways to scrub with a preview, hold for 2x, tap to show the chrome (touch) or to play (mouse). Sources can be one `src` or a list of `sources` with heights for quality choice; `tracks` are caption files, `chapters` and `thumbnails` come from WebVTT files, and `poster` is the first image. Every region of the bar is a slot (`overlay`, `panel`, and more), and a part drawn in a slot finds the player with `usePlayer()` from `march/av`. `onReady` receives the player.

## Props

- `src`: The video URL (a YouTube / Vimeo link shows the safe embed instead).
- `sources`: The same video in several qualities `{ src, type?, height?, label? }`; the first one the browser plays starts.
- `item`: A whole item (title, cover, chapters, tracks, thumbnails) instead of `src`.
- `player`: An existing controller (march/av) to play through; the player does not dispose it.
- `poster`: Picture before it plays (default: the item's cover).
- `title`: The video's title: the region's name, the default `top`, the lock screen.
- `tracks`: Caption languages `{ lang, label?, src | track, default? }` (CaptionOverlay); default: the item's tracks.
- `lang`: The caption language shown (`bind:lang`); null: off; default the `default` track, else off.
- `onLangChange`: Called with the new caption language.
- `chapters`: Chapters, or a WebVTT chapters file URL.
- `thumbnails`: Seekbar preview tiles: a WebVTT thumbnails file URL (sprite `#xywh=`), the tiles, or false.
- `ranges`: Highlighted spans on the Seekbar (intro, recap, credits).
- `marks`: Bookmarks / timestamped comments on the Seekbar.
- `aspect`: Box shape: "16 / 9", 1.5, or "auto" (the video's own, default).
- `fit`: How the picture fills the box: "contain" (default) or "cover".
- `autoplay`: Start playing (browsers allow it muted).
- `muted`: Start muted.
- `loop`: Play again from the start at the end (also in the settings menu).
- `preload`: The <video> preload hint (default "metadata").
- `crossOrigin`: The <video> crossorigin attribute (for caption tracks on another origin).
- `chrome`: The control bar: false drops it (gestures, keys and slots stay).
- `controls`: Which controls the bar shows: true (all, default), false, or a list of names.
- `idleMs`: Ms without movement before the chrome hides while playing (default 2500; 0: never hides).
- `skip`: Seconds the ±buttons, J / L and a double tap jump (default 10).
- `gestures`: Gestures on the picture: true (all, default), false, or a list.
- `holdRate`: Rate while holding (default 2).
- `swipeRange`: Seconds a full-width swipe moves (default: the length, at most 120).
- `keys`: Player keys while focus is inside (mediaKeys options, `captions` key, default "c"); false: none.
- `mediaSession`: Lock screen / headset buttons (Media Session, default true).
- `resume`: Start where it was left (resumePosition; true or its options).
- `top`: Top bar (hides with the chrome); default the title; false: none.
- `overlay`: A layer above the picture, below the chrome; stays when idle (children with class `m-vp-hide-idle` hide).
- `center`: The middle: replaces the big play button; false: none.
- `controlsStart`: At the end of the left group of the bar.
- `controlsEnd`: At the start of the right group of the bar.
- `download`: A download / offline button (e.g. OfflineButton) in the right group.
- `panel`: A side panel (a bottom sheet on narrow players); stays in full screen.
- `end`: Shown when the video ended (up next, replay…).
- `spinner`: The buffering indicator: true (Spinner, default), false or your node.
- `spinnerDelay`: Ms of waiting before the spinner shows (default 300).
- `animations`: Named animations to replace or turn off.
- `motion`: false (or reduced motion): no fades, ripples or pops.
- `labels`: Own texts.
- `onReady`: Called once with the handle.
- `onTimeUpdate`: The time (every frame while playing).
- `onChapter`: The chapter under the time changed.
- `onCue`: The cues showing changed.
- `onControlsVisibleChange`: The chrome showed (true) or hid (false).
- `onError`: A playback or stream error (its text).
- `class`: Extra classes on the root.

## Example

```tsx
import { VideoPlayer } from "march/player";

export const Clip = () => (
  <VideoPlayer
    src="/clip.webm" poster="/clip.jpg"
    tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt", default: true }]}
    chapters="/clip.chapters.vtt" thumbnails="/clip.thumbs.vtt"
  />
);

// quality choice
export const Adaptive = () => (
  <VideoPlayer sources={[{ src: "/a-1080.webm", height: 1080 }, { src: "/a-480.webm", height: 480 }]} />
);
```

## Common mistakes

- Captions in a format the browser does not play natively: they do not need to be WebVTT; `march/captions` reads many formats through `tracks`.
- Forgetting `poster`: the first frame can be black before the video loads.
- Using autoplay with sound: browsers block it; start muted or wait for a gesture.
