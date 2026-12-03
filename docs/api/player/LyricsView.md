`LyricsView` shows synced lyrics. The line that is being sung glides to the middle on a spring of the motion engine, sung lines dim, the next lines wait a little dimmer, and karaoke fills each word as it is sung. A click or Enter on a line seeks there; when the reader scrolls away, a "back to now" chip brings the follow back.

## When to use

- Lyrics next to or under a player, in a full-screen "now playing" page, or a karaoke screen.
- Duets, with a colour and side per singer, and romanization or translations under lines.
- A full transcript with speakers and search: use `TranscriptView`.

## How it works

It reads a `player` (from `march/av`) or a `time` accessor with `onSeek`. Lyrics come as a `track` (`march/captions`), a `src` url in any caption or lyrics format, or raw `text`. The fill uses the file's word times (enhanced LRC, ASS `\k`, Whisper) or, when a line has none, spreads its time over its syllables (`syllables(text, "tr")`, with Turkish vowel rules, through `spreadWords()`). `look` and `animation` choose the style; `speakers` colours and places each singer; `breaks` shows the gap between lines (for example a countdown); `beat` pulses with a level. Following is done by `scrollFollower()`, with a `FollowChip`.

## Props

- `track`: The lyrics as a parsed track (march/captions).
- `src`: URL of a lyrics / caption file in any format (LRC, WebVTT, SRT, ASS, TTML, lyrics JSON…).
- `text`: Raw text: any caption format, or plain lines (shown as a static list).
- `lang`: Language for the syllable split (default: the track's, else "tr").
- `player`: The player to follow and seek (march/av).
- `time`: Current time in seconds (without a player).
- `onSeek`: Called with the start of a line picked by click / Enter (also with a player).
- `onLine`: Called when the line being sung changes.
- `onLoad`: Called with the track once loaded.
- `look`: stage (default), scroll, single or strip.
- `animation`: fill (default karaoke, left→right), fill-up, gradient, ball, glow, grow, blur, rise, drum (3D wheel), typewriter, scramble, wave, none; or `(el, ctx) => handle`.
- `lineIn`: The line entrance alone: a name, your own function, or false (default: what `animation` brings).
- `wordIn`: The word start alone: "lift", "pop", your own function, or false.
- `motion`: false: no motion at all, a plain highlight (reduced motion does the same).
- `beat`: Beat level 0–1 that pulses the active line (an accessor or `{ level() }`).
- `speakers`: Singers by name (cue.speaker): color and side. Unnamed ones alternate start / end.
- `translation`: Show the translation line under each line (default true when the track has them).
- `romanization`: Show the romanization line (default false).
- `syllabify`: Spread a line's time over its syllables when it has no word times (default true).
- `breaks`: Instrumental breaks: "notes" (default, breathing ♪), "countdown" (a ring before the next line) or false.
- `breakGap`: A silence at least this long (s) between lines becomes a break (default 6).
- `plain`: Plain mode: a static list, no dimming, no motion, no auto-scroll.
- `size`: Text size: sm, md (default), lg, xl or a scale number.
- `contrast`: High contrast: full-strength text, sung words underlined, no blur.
- `announce`: Announce each new line in a polite live region (off by default for music; a number = ms between announcements, default 1500).
- `resume`: After the reader scrolls away, follow again after this many ms (default: only the chip).
- `backChip`: The "back to now" chip: true (default), false, or your own node (gets a click).
- `labels`: Own texts.
- `class`: Extra classes on the root.

## Example

```tsx
import { LyricsView } from "march/player";

// follows a player
export const Song = (p: { player: any }) => <LyricsView player={p.player} src="/media/song.lrc" />;

// follows your own time, with a duet
let $t = 0;
export const Duet = (p: { lrc: string }) => (
  <LyricsView
    text={p.lrc} time={() => $t} onSeek={(s) => ($t = s)}
    look="scroll" animation="ball" breaks="countdown"
    speakers={{ F: { color: "brand-pink", side: "end" }, M: { color: "brand-blue" } }}
  />
);
```

## Common mistakes

- Giving neither a `player` nor a `time`: the view cannot know the current line.
- Expecting word-by-word fill from a plain LRC: it spreads the line time over syllables, which is an estimate; use a file with word times for exact fill.
- Giving the view a fixed small height without scrolling room: it needs a box that can scroll.
