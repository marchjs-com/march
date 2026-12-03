`CaptionEditor` is an editor for captions and lyrics. The media plays above a zoomable timeline; under the timeline every cue is a row you can type in. Drag cue blocks to move them, drag their edges to retime them, and drag the word handles of the selected cue for karaoke timing.

## When to use

- Making or fixing subtitles, lyrics or a transcript in the browser, including syncing words by tapping.
- Shifting, scaling or converting the frame rate of a whole track.
- Only showing captions: use `CaptionOverlay` or `LyricsView`.

## How it works

The editor holds a `CueTrack` from `march/captions` and every action is a pure function of the `march/captions` family: moving, retiming, splitting, merging, inserting, deleting, shifting, finding and replacing, and tap-to-sync (`moveCue`, `retimeCue`, `splitCue`, `mergeCues`, `insertCue`, `deleteCues`, `retimeCues`, `replaceText`, `tapStamp`). Each returns a new track, so undo and redo are exact. A cue snaps to its neighbours, the playhead and a beat grid (when you give `bpm`); hold Alt to place it freely. Each row shows a reading-speed meter (`cps`) and the problems `validateCues` finds, each with a one-click fix. Files can come from a `src`, a drop or an open dialog in any `march/captions` format, and the track exports to any of them or to the clipboard.

Keys with focus inside: Space plays or pauses (in tap mode it stamps), Enter goes to the next row, Alt with the arrows nudges 50 ms, S splits, M merges, Insert or N inserts, Delete removes, Ctrl+Z and Ctrl+Shift+Z undo and redo.

## Props

- `track`: The track being edited; `bind:track` writes every change back.
- `setTrack`: Writes the track back (set by `bind:track`).
- `onChange`: Called with the track after every change.
- `src`: A caption or lyrics file to open (any march/captions format; charset and format detected).
- `media`: The audio or video to caption (a URL).
- `player`: A player to read and drive instead (march/av).
- `duration`: Length in seconds when there is no media (default: the last cue's end + 5 s).
- `waveform`: A waveform under the cues: a node, or `(widthPx) => node`.
- `peaks`: Peaks (0–1) drawn as simple bars when no `waveform` is given (the editor never analyses audio itself).
- `zoom`: Pixels per second of the timeline (default 100); `bind:zoom`.
- `setZoom`: Writes the zoom back (set by `bind:zoom`).
- `snap`: Drags snap to neighbours, the playhead and beats (default true; Alt frees one drag).
- `bpm`: Beats per minute: a beat grid on the timeline that drags snap to.
- `tap`: Tap-to-sync mode: false (default), "line" or "word"; `bind:tap`.
- `setTap`: Writes the tap mode back (set by `bind:tap`).
- `validate`: Rules for the inline checks (validateCues options), or false to hide them.
- `formats`: Formats offered by Export (default every format march/captions knows).
- `copyFormat`: Format the Copy button writes (default "srt").
- `filename`: File name without extension for exports (default "captions").
- `onExport`: Called with an export instead of the download.
- `transcribe`: Speech-to-text hook (your service): the Transcribe button shows only when given.
- `lang`: Language of the text (word splitting in word mode; default the track's, else "tr").
- `parts`: Parts to turn off: `{ waveform: false, overview: false }`, or a node to replace the status line.
- `motion`: Row flash on a stamp and the drop glow; false (or reduced motion) turns them off.
- `readonly`: Show only: no edits (playback and export still work).
- `disabled`: Disabled.
- `labels`: Own texts.
- `class`: Extra classes on the root.

## Example

```tsx
import { CaptionEditor } from "march/player";

let $track = { cues: [] as { start: number; end: number; text: string }[] };

export const Editor = () => (
  <CaptionEditor bind:track={$track} media="/media/melody.wav" bpm={96} filename="melody" />
);

// open an existing file and tap it in sync, line by line
export const Tap = () => <CaptionEditor src="/talk.srt" media="/media/talk.mp3" tap="line" />;
```

## Common mistakes

- Giving a `track` and a `src` together and expecting both: the editor edits one track; load the file into a `track` yourself if you need to merge.
- Forgetting `bind:track`: without it the edits are kept inside the editor and you do not see them.
- Expecting the editor to transcribe: it times and edits text; automatic transcription is up to you (the `transcribe` prop).
