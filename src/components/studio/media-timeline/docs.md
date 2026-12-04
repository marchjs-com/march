# MediaTimeline

The multi-track editing timeline of the video editor, the audio editor and the recording studio. It draws a
`march/studio` project (tracks, clips, markers) and edits it only through `studio.do(...)`: every edit is one undo
step and one co-editing operation. Clips are drawn per kind (a Waveform for audio with peaks, a filmstrip of Pictures
or a gradient for video, the text of text clips, a neutral lane for any other kind), dragged with the select, roll,
slip and slide tools, cut with the blade, and snap magnetically to clip edges, the playhead, markers, beats and the
grid. The playhead follows a `transport`; only the clips inside the visible time range are in the page.

```tsx
const s = studio(project), tp = transport({ duration: () => s.duration() })
<MediaTimeline studio={s} transport={tp} bind:zoom={$zoom} bind:tool={$tool} onEdit={(op) => channel.send(op)} />
```

Drags preview the same pure operation (move, trim, roll, slip, slide, fade) on a copy of the project and commit it
once on release. Hold Alt while moving to insert (later clips move right), Shift while trimming to ripple, Ctrl / ⌘ to
drag without snapping. Double-click a marker to rename it; `M` adds one at the playhead.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `studio` | `Studio` | — | required; the session whose project is drawn and edited |
| `transport` | `Transport` | — | the playhead follows it; seeking calls it; Space, J / K / L drive it |
| `zoom` / `bind:zoom` | px per second | `100` | Ctrl / ⌘ + wheel zooms around the pointer; `+` / `-`, `\` fits |
| `minZoom`, `maxZoom` | number | `2`, `4000` | |
| `tool` / `bind:tool` | `"select" \| "blade" \| "roll" \| "slip" \| "slide" \| "hand"` | `"select"` | V B N Y U H |
| `snap` | boolean | `true` | magnetic snapping at first (the magnet button toggles it) |
| `snapThreshold` | px | `8` | |
| `follow` | boolean | `true` | page turns keep the playhead in view while playing |
| `trackHeight` | px or `() => px` | `56` | a track's own `height` wins; a function switches it live |
| `fadeCurve` | `FadeCurve` | `"equal-power"` | curve of fades drawn with the handles of audio clips |
| `ruler`, `headers`, `markers`, `toolbar`, `playhead` | boolean | `true` | parts on / off; `headers` may be a function (switched at a breakpoint without a rebuild) |
| `renderClip` | `(clip, track, { zoom, selected, api }) => Node \| null` | — | a clip's inside; null: the default drawing |
| `renderLane` | `(track, api) => Node \| null` | — | replaces a lane's clips for that track (unknown kinds, automation…) |
| `thumbnails` | `(clip) => string[]` | — | filmstrip images of a video clip (Picture) |
| `clipBadges` | `(clip) => Node \| null` | — | small badges on a clip (speed, grade dot, nested icon) |
| `trackHeader` | `(track, api) => Node \| null` | — | extra controls appended to a track header |
| `toolbarStart`, `toolbarEnd` | node or `(api) => node` | — | toolbar slots |
| `keymap` | `Partial<Record<TimelineAction, string \| false>>` | `TIMELINE_KEYS` | own shortcuts (`mod+shift+z`, `|` alternatives); false turns one off |
| `motion` | `false \| "none"` | — | every animation off (reduced motion is respected anyway) |
| `motions` | `{ move?, add?, split?, snap? }` | — | each `(el, { dx?, dy? }) => void \| Played`, or false |
| `labels` | object | — | own texts (below) |
| `onSelect`, `onEdit(op)`, `onSeek(t)`, `onZoom(z)`, `onToolChange(tool)`, `onClipDoubleClick(clip)`, `onReady(api)` | | | events |
| `class` | class value | — | on the root (`m-mtl`) |

`labels`: `timeline`, `toolbar`, `tools`, `select`, `blade`, `roll`, `slip`, `slide`, `hand`, `snap`, `zoomIn`, `zoomOut`,
`zoomFit`, `ruler`, `playhead`, `markers`, `rename`, `mute`, `solo`, `lock`, `hide`, `arm`, `track(track)`,
`clip(clip, track)`, `snapKind(kind)`, `announce(kind, detail)`.

The api (`onReady`, slots, `renderLane`, `trackHeader`): `{ playhead(), selection(), zoom(), setZoom(z), seek(t),
selectClips(ids, add?), scrollTo(t), timeAt(clientX), trackAt(clientY), tool(), setTool(tool), root }`. `timeAt` gives the
seconds under a viewport x (RTL-aware, follows scroll and zoom) and `trackAt` the track under a viewport y (null outside
the rows): use them to drop things on the timeline without reading its inner classes.

```tsx
<MediaTimeline studio={s} toolbar={false} markers={false} trackHeight={72}
  keymap={{ split: "mod+k", toolHand: false }}
  clipBadges={(c) => (c.speed && c.speed !== 1 ? <Badge size="xs">{Math.round(c.speed * 100)}%</Badge> : null)}
  renderLane={(track) => (track.kind === "midi" ? <PianoRoll track={track} /> : null)}
  motions={{ add: false, move: (el, { dx }) => play(el, [{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 160 }) }} />
```

Shortcuts (`TIMELINE_KEYS`): V / B / N / Y / U / H tools · S split at the playhead (the selected clips, else every
unlocked track) · M marker · Delete / Backspace lift · Shift+Delete ripple delete · Ctrl / ⌘+Z undo, +Shift+Z (or
Ctrl+Y) redo · Ctrl / ⌘+D duplicate · Space play / pause · J / K / L shuttle · + / - zoom, `\` fit · Home / End · ← →
previous / next clip, ↑ ↓ the clip on the track above / below · Alt+← → nudge one frame (Shift: ten) · Escape clears
the selection.

Helpers in `march/studio/view`: `timeToPx`, `pxToTime`, `zoomAround`, `fitZoom`, `visibleRange`, `clipsInRange`,
`trackLayout`, `rowAt`, `rulerSteps`, `gridStep`, `followScroll`, `rulerLabel`.

## Accessibility

The lanes are one `grid` with one Tab stop (`aria-multiselectable`): each track is a `row` that owns its header
(`rowheader`) and its clips (`gridcell`, `aria-selected`, named with their times); the active clip is the
`aria-activedescendant` and the arrow keys move it. The track toggles are IconButtons with `aria-pressed`; the tools
are a radio group (Segmented); the ruler's playhead is a slider. Every edit made here is announced in a polite live
region ("Split clip at 00:00:03:12"). Markers are buttons: Enter or F2 renames, Delete removes. Time runs along the
inline direction: in a right-to-left page it runs right to left, with the ruler, clips, playhead, drags and arrow keys
mirrored together. Animations follow the motion engine (global speed, pause and reduced motion apply).

## Composed of

TimeRuler (ruler and its playhead slider), Toolbar with Segmented (tools) and IconButton (magnet, zoom), IconButton
(track toggles), Waveform (audio clips with peaks), Picture (video filmstrips), Popover's PopoverPanel with TextInput
(marker rename); the drag behavior (`pointerDrag`), the motion engine (`play`, `onFrame` write phase) and the pure
operations and view math of `march/studio`.
