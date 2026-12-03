# CaptionEditor

A lyrics and caption editor. The media plays above a zoomable timeline: drag a cue block to move it, drag its edges to retime it (it snaps to its neighbours, the playhead and a beat grid; hold Alt to place it freely), drag the word handles inside the selected cue for karaoke timing. Under the timeline every cue is a row you can type in (start and end accept "1:23.4"), with a reading-speed meter and the problems `validateCues` finds, each with a one-click fix. Tap-to-sync stamps the next line (or word) with Space while it plays. Split, merge, insert, delete, shift, scale, 25 ↔ 23.976 fps, find and replace, undo; export to any march/captions format, copy to the clipboard. Files come from `src`, a drop, a paste or the Open button (format and charset detected).

```tsx
<CaptionEditor bind:track={$track} media="/media/melody.wav" bpm={96} filename="melody" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `track` | `CueTrack` / accessor | | `bind:track` writes every change back; `onChange(track)` too |
| `src` | `string` | | a caption / lyrics file (any march/captions format), loaded through march/net |
| `media` | `string` | | the audio or video to caption (drawn with `Media`, driven by a `mediaPlayer`) |
| `player` | `MediaPlayer` | | an existing player to read and drive instead |
| `duration` | `number` | last end + 5 s | without media |
| `waveform` | node / `(widthPx) => node` | | under the cues (the Waveform component of march/audio fits here) |
| `peaks` | `number[]` (0–1) | | drawn as simple bars when no `waveform`; the editor never analyses audio itself |
| `zoom` | `number` | `100` | pixels per second; `bind:zoom`; Ctrl+wheel and the ± buttons change it |
| `snap` | `boolean` | `true` | neighbours, playhead, beats; Alt frees one drag |
| `bpm` | `number` | | draws a beat grid that drags snap to |
| `tap` | `false` `"line"` `"word"` | `false` | tap-to-sync mode; `bind:tap` |
| `validate` | `ValidateOptions` / `false` | defaults of `validateCues` | inline checks and fixes; `maxCps` also scales the meter |
| `formats` | `string[]` | `captionFormats()` | the Export menu |
| `copyFormat` | `string` | `"srt"` | what Copy writes |
| `filename` | `string` | `"captions"` | without extension |
| `onExport` | `(format, text) => void` | | instead of the download |
| `transcribe` | `(audio: { src?, blob? }, { lang }) => Promise<CueTrack>` | | your speech-to-text service; the Transcribe button shows only when given |
| `lang` | `string` | the track's, else `"tr"` | word splitting in word mode (Turkish syllables) |
| `parts` | `{ toolbar?, transport?, overview?, timeline?, waveform?, list?, status? }` | all on | `false` turns a part off |
| `motion` | `boolean` | `true` | row flash on a stamp, transitions; reduced motion turns them off |
| `readonly` / `disabled` | `boolean` | | no edits (playback, export and copy still work) |
| `labels` | `CaptionEditorLabels` | | every text: `editor`, `split`, `merge`, `tap`, `export`, `empty`, `drop`… |
| `class` | `string` | | |

Exported helpers (pure, on a `CueTrack`): `splitCue`, `mergeCues`, `insertCue`, `deleteCues`, `moveCue`, `retimeCue`, `retimeCues`, `setWordTime`, `timeWords`, `replaceText`, `tapStamp`, `snapTo`, `beats`, `cps`, `fieldTime`, `linesToTrack`.

## Keyboard

| Key | |
|---|---|
| Space | play / pause; in tap mode: stamp the next line or word (the first press starts playback) |
| Enter (in a text) | next row (Shift+Enter: a new line in the cue) |
| Alt+← / Alt+→ | nudge the selected cues by 50 ms (Shift: 500 ms) |
| ← / → on a cue block, an edge or a word handle | move / retime by 50 ms (Shift: 500 ms) |
| ↑ / ↓ on a cue block | previous / next cue |
| S | split at the playhead (or at the caret when a text has focus and the Split button is pressed) |
| M | merge with the next cue |
| N / Insert | insert a cue at the playhead |
| Delete | delete the selected cues |
| Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y | undo / redo (drags are one step each, typing merges) |

## Accessibility

The editor is a `region`; the list is a `grid` (`row`, `columnheader`, `gridcell`, `aria-selected`, multi-select with Shift / Ctrl). Cue blocks are focusable groups (`aria-roledescription="cue"`, one Tab stop); their edges and word handles are `slider`s with `aria-valuetext` times ("0:01.20"). The reading speed is a `meter`. The next line in tap mode is announced politely. Drops are never the only way in: the Open button and paste work too. RTL mirrors the timeline and the nudge keys.

## Composed of

PlayButton, TimeDisplay, SpeedControl, Seekbar (overview), TimeRuler, Media, Button, IconButton, CopyButton, Menu, Badge, Segmented, TextInput, Textarea, NumberInput, Toolbar. Behaviors: drag (`draggable`), dropzone, `undoHistory`.
