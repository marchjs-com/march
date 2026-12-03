# LyricsView

Synced lyrics. The line being sung glides to the middle on a spring of the motion engine, sung lines dim, the next ones
wait a little dimmer, and karaoke fills each word as it is sung: from the file's word times (enhanced LRC, ASS `\k`,
Whisper…) or, when a line has none, from its time spread over its syllables (`syllables(text, "tr")`, Turkish
vowel rules). A click or Enter on a line seeks there; when the reader scrolls away, a "back to now" chip brings the
follow back. Reads a `player` (march/av) or a `time` accessor with `onSeek`; lyrics come as a `track` (march/captions),
a `src` URL in any caption / lyrics format, or raw `text`.

```tsx
<LyricsView player={player} src="/media/song.lrc" />
<LyricsView track={track} time={$t} onSeek={(s) => ($t = s)} look="scroll" animation="ball" />
<LyricsView text={lrc} player={player} look="single" animation="drum" breaks="countdown"
  speakers={{ F: { color: "brand-pink", side: "end" }, M: { color: "brand-blue" } }} romanization beat={() => $level} />
<LyricsView player={player} track={track} lineIn={(el, ctx) => myEffect(el, ctx)} wordIn="pop" />
```

## Props

| Prop | |
|---|---|
| `track` / `src` / `text` | The lyrics: a CueTrack, a URL (any format: LRC, WebVTT, SRT, ASS, TTML, lyrics JSON…), or raw text (any format, or plain lines → a static list). Without them, the player item's `tracks` entry of kind `lyrics`. |
| `player` | A MediaPlayer: reads `time()`, seeks with `seek()`. |
| `time` / `onSeek` | Without a player: the current time (seconds) and what a picked line calls. `onSeek` is called with a player too. |
| `onLine` / `onLoad` | The sung line changed `(cue, index)`; the track loaded. |
| `look` | `stage` (default: big lines, distant ones blurred), `scroll` (a coloured block), `single` (one line, cross-fade), `strip` (a caption strip: this line and the next). |
| `animation` | `fill` (default karaoke, left→right; mirrored in RTL), `fill-up`, `gradient`, `ball` (a ball hops syllable to syllable), `glow`, `grow`, `blur`, `rise`, `drum` (3D wheel), `typewriter`, `scramble`, `wave`, `none`; or your own `(textEl, ctx) => ({ stop })`. |
| `lineIn` | The line entrance alone: `rise`, `blurIn`, `pop`, `typewriter`, `scramble`, `wave`, `glow` (march/motion/text), your own function, or `false`. |
| `wordIn` | The word start alone: `lift`, `pop`, your own `(wordEl, ctx) => …`, or `false`. |
| `motion` | `false`: no motion, a plain highlight (reduced motion does the same). |
| `beat` | A 0–1 level, `() => number` or `{ level() }` (an audio source): the active line swells and glows with it. |
| `speakers` | `{ [name]: { color, side } }` for duets (`cue.speaker`); unnamed singers alternate start / end. Background vocals (`kind: "background"`) are smaller, dimmer and sing along with the main line. |
| `translation` / `romanization` | Show `cue.translation` (default on) / `cue.romanized` (default off) under each line. |
| `syllabify` / `lang` | Spread a line without word times over its syllables (default `true`; language from `lang`, the track, else `tr`). |
| `breaks` / `breakGap` | Instrumental breaks (instrumental cues, an intro, a silence ≥ `breakGap` s, default 6): `notes` (breathing ♪ … ♪), `countdown` (a ring and three dots before the next line), `false`. |
| `plain` | A static list: no dimming, no blur, no motion, no auto-scroll; the line being sung is marked. |
| `size` | `sm`, `md` (default), `lg`, `xl` or a scale number. |
| `contrast` | High contrast: full-strength text, sung words underlined, no blur. |
| `announce` | A polite live region reads each new line (off by default for music; a number sets ms between announcements, default 1500). |
| `resume` | After the reader scrolls away, follow again after this many ms (default: only the chip). |
| `backChip` | The "back to now" chip: `true` (default), `false`, or your own node. |
| `labels` | `{ back, list, loading, error, empty, instrumental }`. |
| `class` | Extra classes; other attributes go to the root (`dir="rtl"`, `style` height…). |

`syllables(text, lang)` and `spreadWords(cue, lang)` are exported for your own karaoke timing.

## Accessibility

- The lines are a list (`aria-label` "Lyrics"); each line is a native button (Enter / Space seek) with one tab stop and
  roving focus (↑ ↓ Home End); the sung line has `aria-current`. Breaks are named "Instrumental".
- Words are drawn as spans of the line's own text: a screen reader reads the line, never letters. Line animations run
  through march/motion/text, which keeps an accessible copy of the text.
- `announce` adds a polite, throttled live region (off by default: music should not talk over itself).
- Reduced motion or `motion={false}`: no scroll spring (it jumps), no line / word effects, no ball, no drum; the
  sung word is still marked. `plain`, `contrast` and `size` serve low vision; forced colors keep a visible highlight.
- RTL: lines align to the start side, the karaoke fill runs right → left.

## Composed of

FollowChip (the "back to now" chip and `scrollFollower`: the glide to the sung line, paused by the reader's scroll).
