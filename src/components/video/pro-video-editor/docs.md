# ProVideoEditor

The professional video editor. It is VideoEditor (march/studio: a program monitor over a multi-track MediaTimeline,
media, text, inspector, effects through march/vfx, versions, the project file and export) with five more panels on
the same studio:

- **Bins**: MediaBins over `project.ext.bins` (folders, smart collections, search, labels). Enter or double-click
  opens an item in the source monitor; a subclip brings its marks.
- **Source**: VideoMonitor in source mode (J-K-L, I / O marks, go-to timecode). Insert and overwrite are three-point
  edits (`march/video/pro/edit`) at the timeline playhead, its picture on the first video track and its sound on the
  first audio track.
- **Speed**: TimeRemapEditor for the selected clip (ramps, reverse, freeze frame, frame blending).
- **Color**: a primary grade of the selected clip (temperature, tint, lift, gamma, gain, contrast, saturation, hue),
  stored as the clip's single `grade` effect (`march/video/pro/color/grade`) and drawn on the monitor and in the
  export by `gradeEffects()` (`march/video/pro/color/effect`).
- **Trim**: TrimMonitor on the cut nearest the playhead (on the selected clip's track): ripple the outgoing or the
  incoming side, or roll the cut.

Every edit is a studio operation (`installPro()` of `march/video/pro/ops` registers them), so it is one undo step,
goes into versions and travels as one co-editing operation. Clips on the timeline carry badges for speed, grade and
nested sequences.

```tsx
import { ProVideoEditor } from "march/components/video/pro-video-editor";
import { vfxEffects, vfxEffectList } from "march/studio/vfx";
import "march/vfx/filters/vhs";

<ProVideoEditor project={project} effects={{ list: vfxEffectList, render: vfxEffects() }} encoder={encoder}
  onReady={(api) => api.loadSource("interview")} />
```

## Props

Every VideoEditor prop (`studio`, `project`, `transport`, `files`, `library`, `encoder`, `recorder`, `audio`, `panel`,
`split`, `compactWidth`, `keymap`, `panels`, `topStart`, `topEnd`, `viewerProps`, `timelineProps`, `media`, `text`,
`inspector`, `export`, `aspect`, `versions`, `file`, `topBar`, `onChange`, `onExport`, `motion`, `motions`, `class`),
and:

| Prop | Type | Default | |
|---|---|---|---|
| `effects` | `{ list, render }` / `false` | every registered march/vfx filter | the Effects panel and runner; the grade draws either way |
| `bins`, `source`, `speed`, `color`, `trim` | boolean | `true` | the pro panels |
| `badges` | boolean | `true` | speed / grade / nest badges on clips (`timelineProps.clipBadges` replaces them) |
| `binsProps`, `sourceProps`, `remapProps`, `trimProps` | object | — | props handed to MediaBins, VideoMonitor, TimeRemapEditor, TrimMonitor |
| `labels` | object | — | VideoEditor's texts and `bins`, `source`, `speed`, `color`, `trim`, `insert`, `overwrite`, `noClip`, `noCut`, `resetGrade`, `temperature`… |
| `onReady` | `(api) => void` | — | VideoEditor's api plus `loadSource(media, marks?)`, `source()`, `insert(marks?)`, `overwrite(marks?)` |

`proProject(name)` makes the starting sequence (V2, V1, A1, A2); `cutAt(project, track, t)` finds the cut the Trim
panel works on.

```tsx
<ProVideoEditor project={p} color={false} trim={false} badges={false} motion={false}
  labels={{ bins: "Library", insert: "Add here" }} sourceProps={{ shuttle: false }} />
```

## Keyboard

VideoEditor's keys (Space, Ctrl / ⌘ + Z, Ctrl / ⌘ + E…) and each part's own: the source monitor's J-K-L, I / O and
`,` / `.` (insert / overwrite), the trim monitor's `[`, `]`, `\` and Ctrl / ⌘ + arrows, the bins' Enter / F2 / Delete,
the speed graph's arrows.

## Accessibility

The editor is a labelled region; each panel is a tab of the side panel (a bottom sheet on narrow screens); every part
keeps its own roles (sliders with value texts, the bins' listbox, the monitors' toggle buttons) and edits are announced
by VideoEditor's live region.

## Composed of

VideoEditor, MediaBins, VideoMonitor, TimeRemapEditor, TrimMonitor, AdjustSlider, Badge, Button, Empty; the pure
modules of `march/video/pro/*` (edit, trim, remap, bins, color/grade, color/effect, ops).
