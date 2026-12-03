`TranscriptView` shows the whole transcript of a recording, grouped into paragraphs by speaker (an avatar, a coloured name and a timestamp that seeks). Click any word to jump to it; the spoken word is marked by a pill that glides from word to word; the view follows the time until the reader scrolls away (a "back to now" chip brings it back). A search box counts the matches and walks them, and copy and export write SRT, WebVTT, text or JSON.

## When to use

- A podcast, a lecture or a meeting recording with a transcript (Whisper or any caption file).
- Language learning, with glosses and pronunciation on words.
- Short synced lyrics: use `LyricsView`; captions on video: `CaptionOverlay`.

## How it works

It reads a `player` (from `march/av`) or `time` with `onSeek`, and a `track`, a `src` (any `march/captions` format, including Whisper JSON) or `cues`. Paragraphs come from `buildParagraphs()` (a new one when the speaker changes, after a pause longer than `gap`, or after `max` seconds). `speakers` maps ids to `{ name, avatar, color }`; names are shown with `SpeakerLabel` colours. Long transcripts draw only the visible paragraphs. Search is aware of Turkish letters ("istanbul" finds "İstanbul"). Copy writes `transcriptText()`; export uses `march/captions`. `dictionary` and `speak` add glosses and pronunciation to words.

## Props

- `track`: The transcript (Whisper JSON with words and speakers is ideal; any march/captions track works).
- `src`: A transcript file to load (march/captions detects the format).
- `lang`: Language of the text (default the track's).
- `player`: The player to follow and seek (march/av).
- `time`: The time in seconds (without a player).
- `onSeek`: Called with the time to seek to (a word, a timestamp, a paragraph).
- `speakers`: Names, avatars and colors by speaker id (`{ SPEAKER_00: { name: "Mert", avatar } }`); false hides speakers.
- `avatars`: Avatars beside the names (default true).
- `timestamps`: Timestamps that seek (default true).
- `follow`: Follow the time while playing (default true); the reader's scroll pauses it.
- `highlight`: Mark the spoken "word" (default), only the "paragraph", or nothing (false).
- `search`: The search box (default true).
- `query`: The search text (`bind:query`).
- `tools`: Copy and export tools: false, or which (default copy, srt, vtt, txt, json).
- `filename`: File name without extension for exports (default "transcript").
- `onExport`: Called with an export instead of the download.
- `virtualize`: Draw only the visible paragraphs: true, false, or from how many (default 300).
- `gap`: A pause longer than this many seconds starts a paragraph (default 2).
- `onWord`: Called with a word clicked (before the seek).
- `motion`: false (or reduced motion): the highlight jumps, the view jumps.
- `dictionary`: Word glosses `(word, { lang, cue, target }) => gloss | null` (cached): a small gloss over every word of the drawn paragraphs.
- `hints`: "inline" (default with a dictionary) or false (no glosses).
- `targetLang`: Language to explain words in (default the page's language).
- `speak`: Pronunciation `(text, lang)`; default: the system voice (speechSynthesis) when there is one, the word being said marked; false: none.
- `sayButton`: A "read aloud" button on each paragraph (default: with a dictionary, when a voice exists).
- `labels`: Own texts: region, list, search, matches ("{0} of {1}"), none, prev, next, copy, export, back, empty, loading, seek ("Go to {0}"), say ("Read aloud"), formats.
- `class`: Extra classes on the root.

## Example

```tsx
import { TranscriptView } from "march/player";

export const Transcript = (p: { player: any }) => (
  <TranscriptView
    player={p.player}
    src="/podcast.whisper.json"
    speakers={{ SPEAKER_00: { name: "Mert" }, SPEAKER_01: { name: "Ece", color: "brand-pink" } }}
  />
);
```

## Common mistakes

- Leaving speaker ids unmapped: you will see `SPEAKER_00`; give `speakers` with names.
- Giving a track with only line times and expecting exact word highlight: words get an even spread over the line, which is an estimate.
- Showing very long transcripts without a fixed-height container: give the view a height so it can scroll and virtualise.
