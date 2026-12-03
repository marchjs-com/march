`KaraokeScore` lets people sing along and scores them. A pitch lane scrolls the melody's notes past a playhead while the singer's voice is drawn live over them on a canvas: notes that are hit glow, notes that are missed dim, and the dot on the playhead turns green while the singer is on pitch.

## When to use

- A karaoke or singing-practice screen with a melody, a lyrics file and a microphone.
- A demo without a microphone, using a simulated singer.
- Only showing lyrics: use `LyricsView`.

## How it works

The voice comes from any pitch source: `audioSource("mic")` from `march/audio` (the "Start microphone" button asks for it through `requestSource`), `demoSinger()` from `march/av/pitch` for demos, or your own. Pitch detection is YIN, from `march/av/pitch`. The melody is a list of notes or text such as `"bpm 120\n@0 C4:1 E4:1 G4:2"`. The canvas is drawn by the motion engine, at most once per frame and not at all off screen. The view adds a rolling score (`CountRoll`), a streak flame that grows hotter at 3, 8 and 15 in a row, a rating after each lyric line, the lyrics (`LyricsView`, `strip` or `single`) and a summary card at the end. `difficulty` sets how close the pitch must be.

## Props

- `player`: The backing track (march/av): its time drives the lane; "Sing again" seeks it to 0.
- `time`: The song time in seconds without a player.
- `notes` (required): The melody: a NoteTrack (`[{ start, end, midi }]`) or text / JSON for parseNoteTrack ("bpm 120\n@4 A4:.5 C5:.5").
- `source`: The voice: `audioSource("mic")` (march/audio), `demoSinger(…)` (march/av/pitch) or any PitchSource. Already active → scored at once; else the start button starts it.
- `requestSource`: Without `source`: the start button calls this for one (e.g. `() => audioSource("mic")`); it is started, and stopped on unmount.
- `detect`: Your own pitch detector (an ML model…): `(samples, sampleRate) => { hz, clarity } | null`. Default YIN (march/av/pitch).
- `pitchOptions`: Options of the built-in detector (minHz, maxHz, threshold, minLevel).
- `lyrics`: The lyrics under the lane (LyricsView): a CueTrack or raw text (LRC…); false: none. Lines are rated one by one.
- `lyricsSrc`: URL of the lyrics (any format LyricsView reads).
- `lyricsLook`: "strip" (default: this line and the next) or "single".
- `lyricsProps`: More LyricsView props (animation, speakers, size…).
- `difficulty`: How close counts as on pitch: easy (80 cents), normal (50, default), hard (25) or cents.
- `octaveFree`: Any octave counts (default true).
- `hitRatio`: Share of a note's time that must be on pitch for a hit, 0–1. Default 0.5.
- `latency`: The microphone's delay in seconds (the voice is scored this much earlier). Default 0.
- `window`: Seconds of song across the lane. Default 6.
- `range`: The lane's MIDI range `[low, high]` (default: the melody's, with room).
- `trace`: Draw your voice's pitch trace (default true).
- `noteNames`: Note names on the lane's C lines and on the current note (default true).
- `counter`: The score counter: true (default), false, or `(score) => node`.
- `streak`: The streak flame: true (default), false, or `(streak) => node`.
- `rating`: The line rating badge: true (default), false, or `(rating) => node`.
- `summary`: The summary card at the end: true (default), false, or `(state, again) => node`.
- `startButton`: The start / stop microphone button: true (default), false, or `(toggle, listening) => node`.
- `ratings`: Rating steps, highest first (default 90 Perfect!, 75 Great!, 50 Good, 25 Okay, 0 Missed).
- `announce`: Announce each line's rating and the final score politely (default true; never per frame).
- `motion`: false: no motion (static lane, no pops); reduced motion does the same.
- `labels`: Own texts.
- `onScore`: After each judged note (not per frame).
- `onNote`: A note was judged.
- `onLine`: A line was rated.
- `onFinish`: Every note is judged (or the player ended).
- `onRestart`: "Sing again" was pressed (with a player it also seeks to 0 and plays).
- `onListen`: Listening started / stopped.
- `onReady`: The handle (reset, finish, listen, stop, state).
- `class`: Extra classes on the root.

## Example

```tsx
import { KaraokeScore } from "march/player";
import { audioSource } from "march/audio";

export const Sing = (p: { player: any }) => (
  <KaraokeScore
    player={p.player}
    notes={"bpm 120\n@0 C4:1 E4:1 G4:2"}
    lyricsSrc="/media/song.lrc"
    requestSource={() => audioSource("mic")}
    difficulty="normal"
  />
);
```

## Common mistakes

- Expecting it to ask for the microphone by itself: pass a `requestSource` (or a `source`), and the user presses "Start microphone".
- A melody in the wrong octave: notes are in scientific pitch notation (`C4` is middle C).
- Using it over HTTP: browsers allow microphones only on secure pages.
