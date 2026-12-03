`CaptionOverlay` draws captions over a video, or over anything: the cue that is showing now, from one of several language tracks, with a second language stacked under it for dual captions. It follows the position the file gives (WebVTT `line`, `position` and `align`, ASS anchors, vertical text), shows speaker names and sound cues, and can turn words into buttons for a dictionary gloss and pronunciation.

## When to use

- Captions over a `Media` or `VideoPlayer` (the player already includes one), or over your own picture.
- Language learning: two languages, glosses over words, a pronounce button.
- Live captions from a socket or a speech recogniser.
- Only lyrics in a list: use `LyricsView`; only a full text: `TranscriptView`.

## How it works

Put it inside a positioned box over the picture. Give it a `player` (from `march/av`) or a `time`, and `tracks` (urls in any `march/captions` format) or a ready `track`. The viewer's look (font, size, colours, box, edge and position) comes from `captionPrefs()` as `--m-cap-*` variables; `CaptionSettings` edits it with a live preview.

Other abilities: a "smart position" that moves the box off text burned into the picture (`detectTextBands()` and `avoidShift()`), speaker labels and sound cues (`cueSpeaker()`, `isSoundCue()`), `onWord` to make words buttons, `dictionary` to show glosses (`lookupWord()`), and `live` feeds (`connectLive()` and `rollLines()`).

## Props

- `tracks`: Language tracks: `{ lang, label?, track | src, default? }[]` (default: the caption tracks of `player.item()`).
- `track`: One parsed track, instead of `tracks`.
- `lang`: The language shown (`bind:lang`); null or "off" hides captions; default: the `default` track, else the first.
- `secondLang`: A second language stacked under the first (dual captions, language learning).
- `player`: The player whose time drives the cues (march/av).
- `time`: The time in seconds (without a player).
- `video`: The video for `avoid="auto"` (default: the player's element).
- `settings`: Look settings forced by the app (they win over the saved ones).
- `storageKey`: Storage key of the viewer's look (default "m-captions"); false: not saved.
- `speakers`: Speaker names: "chip" (default, a colored name), "label" ("[MERT]") or false.
- `sdh`: SDH: false hides speaker names and sounds; or `{ speakers, sounds }`.
- `soundIcon`: Glyph before a sound cue: default ♪ for music, 🔊 otherwise; text, a node, or false.
- `onWord`: Makes every word a button: `(word, cue, lang)` (a dictionary, a translation popover).
- `avoid`: Burned-in text to keep clear of: rectangles (0–1 of the frame), a function of time, or "auto" (looks at the frame).
- `avoidEvery`: Seconds between frame looks for `avoid="auto"` (default 2).
- `live`: Live captions: a ws:/wss: URL, an event-stream URL, an async iterable or a callback feed.
- `liveLines`: Rolling lines of live captions (default 2).
- `liveHold`: Live captions clear after this many ms without a message (default 6000; 0: never).
- `animation`: How a cue comes in: "fade" (default), "rise", "none" or `(el, cue) => …`.
- `motion`: false (or reduced motion): cues appear and move at once.
- `announce`: Read new cues aloud through a polite live region (default false: a video's own captions would be read twice).
- `colors`: Keep colors from the file (default true).
- `inline`: Flows in the page instead of covering its positioned parent.
- `onCue`: Called with the cues showing now when they change.
- `onError`: A track file failed to load, or the live feed failed.
- `dictionary`: Word glosses: `(word, { lang, cue, target }) => gloss | null` (sync or async, cached per word); words become buttons that open a gloss popover.
- `hints`: How glosses show: "popover" (default, under the tapped word), "inline" (small glosses over every word too) or false.
- `targetLang`: Language to explain words in (default: `secondLang`, else the page's language).
- `speak`: Pronunciation `(text, lang)`; default: the system voice (speechSynthesis) when there is one, the spoken word highlighted; false: none.
- `sayButton`: A "say the line" button on each cue (default: when words are buttons and a voice exists).
- `labels`: Own texts: `region` ("Captions"), `live`, `say` ("Say the line"), `pronounce` ("Pronounce {0}"), `lookup` ("Looking up…"), `notFound`, `gloss` ("Meaning of {0}").
- `class`: Extra classes on the root.

## Example

```tsx
import { Media } from "march/ui";
import { CaptionOverlay } from "march/player";

export const Clip = (p: { player: any }) => (
  <div style={{ position: "relative" }}>
    <Media kind="video" src="/clip.webm" />
    <CaptionOverlay
      player={p.player} lang="tr" secondLang="en"
      tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt" }, { lang: "en", label: "English", src: "/clip.en.vtt" }]}
    />
  </div>
);
```

## Common mistakes

- Placing it in a box that is not positioned: it fills the nearest positioned ancestor, so give the wrapper `position: relative`.
- Passing a `dictionary` that creates a new function on every render: results are cached per function, so each render looks every word up again.
- Expecting it to play the media: it only draws; the player is yours.
