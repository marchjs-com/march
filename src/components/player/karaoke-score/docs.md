# KaraokeScore

Sing along and get scored. A pitch lane scrolls the melody's notes past a playhead while your voice is drawn live over
them on a canvas (the motion engine draws it: one draw per frame at most, none off screen): notes you hit glow, notes
you miss dim, the dot on the playhead turns green while you are on pitch. A rolling score (CountRoll), a streak flame
that gets hotter at 3, 8 and 15 in a row, a rating after each lyric line ("Harika!", "İyi"…), the lyrics underneath
(LyricsView, `strip` or `single`) and a summary card at the end. The voice comes from any PitchSource: march/audio's
`audioSource("mic")` (the "Start microphone" button asks for it through `requestSource`), `demoSinger()` from
march/av/pitch for demos without a microphone, or your own. Pitch detection is YIN from march/av/pitch.

```tsx
import { audioSource } from "march/audio"
import { demoSinger, parseNoteTrack } from "march/av/pitch"
<KaraokeScore player={player} notes={melody} lyricsSrc="/media/song.lrc" requestSource={() => audioSource("mic")} />
<KaraokeScore time={$t} notes={"bpm 120\n@0 C4:1 E4:1 G4:2"} source={demoSinger({ notes, time: () => $t })} difficulty="hard" />
<KaraokeScore player={player} notes={notes} lyrics={lrcText} lyricsLook="single" ratings={[{ min: 60, label: "Süper" }, { min: 0, label: "Bir daha" }]}
  summary={(st, again) => <MyCard score={st.score} onAgain={again} />} />
```

## Props

| Prop | |
|---|---|
| `player` / `time` | The backing track (march/av MediaPlayer: its `time()` drives the lane; `ended()` shows the summary; "Sing again" seeks to 0 and plays), or a time accessor in seconds. |
| `notes` | The melody: a NoteTrack `[{ start, end, midi }]` or text / JSON for `parseNoteTrack` (`bpm 120` then `@4 A4:.5 C5:.5 r:.25 E5:1`, or `start end note` lines). |
| `source` | A PitchSource (`waveform(out)`, `sampleRate()`, optional `start`/`stop`/`active`/`error`/`use`/`onUpdate`): `audioSource("mic")`, `demoSinger(…)`… Already active: scored at once. |
| `requestSource` | Without `source`: the start button calls it for one (`() => audioSource("mic")`), starts it, and stops it on unmount. |
| `detect` / `pitchOptions` | Your own detector `(samples, sampleRate) => { hz, clarity } \| null` (a model…), or the built-in YIN's `minHz`, `maxHz`, `threshold`, `minLevel`. |
| `lyrics` / `lyricsSrc` / `lyricsLook` / `lyricsProps` | Lyrics under the lane (a CueTrack, raw text or a URL; `strip` default or `single`; more LyricsView props). Each lyric line is rated; without lyrics the melody's phrases are. |
| `difficulty` | `easy` (80 cents), `normal` (50, default), `hard` (25) or cents. |
| `octaveFree` | Any octave counts (default `true`): a man singing a woman's line an octave down is on pitch. |
| `hitRatio` / `latency` | Share of a note that must be on pitch for a hit (0.5); the microphone's delay in seconds (0). |
| `window` / `range` / `trace` / `noteNames` | Seconds across the lane (6); the MIDI range (default the melody's); the voice trace (on); note names on C lines and the current note (on). |
| `counter` / `streak` / `rating` / `summary` / `startButton` | Each part: `true` (default), `false`, or your own `(…) => node` (score accessor, streak accessor, the rating, `(state, again)`, `(toggle, listening)`). |
| `ratings` | Steps highest first, `[{ min, label, tone }]` (default 90 Perfect! · 75 Great! · 50 Good · 25 Okay · 0 Missed, through `t```). |
| `announce` | Polite announcements per line and at the end (default `true`; never per frame). |
| `motion` | `false`: a static lane (the current line's notes as bars), no pops; reduced motion does the same. |
| `labels` | `{ group, lane, score, start, stop, listening, denied, unavailable, streak(n), line(rating), final(score), summary, again, notesHit, accuracy, bestStreak }`. |
| `onScore` / `onNote` / `onLine` / `onFinish` / `onRestart` / `onListen` / `onReady` | After each judged note `(state)`; a note `(index, result)`; a rated line `(rating)`; the end `(state)`; "Sing again"; listening on/off; the handle `{ reset, finish, listen, stop, state }`. |
| `class` | Extra classes; other attributes go to the root. Colours: `--m-ks-bar`, `--m-ks-hit`, `--m-ks-miss`, `--m-ks-voice`, `--m-ks-head`, `--m-ks-grid`, `--m-ks-text`; lane height `--m-ks-lane-h`. |

march/av/pitch also exports `detectPitch`, `hzToMidi`, `midiToHz`, `midiToName`, `nameToMidi`, `centsOff`,
`parseNoteTrack`, `scorer` and `demoSinger` for your own games.

## Accessibility

- The whole is a group named "Karaoke score"; the lane is one image ("Pitch lane: the melody's notes and your voice"),
  the canvas itself is hidden from readers.
- A polite live region says each line's rating and score ("Great!: 82 points") and the final score: once per line, never
  per frame. The score is a CountRoll: readers get the full number, not the rolling digits.
- The microphone button is a toggle (`aria-pressed`); a refused or missing microphone is an alert.
- Reduced motion (or `motion={false}`): the lane does not scroll; the current line's notes stand as static bars with the
  playhead moving across them; no glow, pops or bounces.
- RTL: time runs right to left in the lane.

## Composed of

CountRoll (the score), LyricsView (the lyrics lane), Button (microphone, "Sing again"), Card (the summary).
