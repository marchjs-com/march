# VideoEditor

A friendly, quick video editor for creators, on a phone or a desktop: the program monitor (VideoViewer) over the
multi-track timeline (MediaTimeline) in a resizable split, and a side panel with the media bin, text presets, the clip
inspector and the clip's effects. The top bar holds the project name, undo / redo, the 16:9 / 9:16 / 1:1 switch,
versions, the project file and Export. Every edit goes through `studio.do(...)`: one undo step and one co-editing
operation each. Below 720 px of width the panels open as a bottom sheet and the timeline drops its track headers
(the same timeline, switched live: no rebuild, the selection and scroll stay). Media dragged from the bin lands at the
time and track under the pointer (the timeline api's `timeAt` / `trackAt`).

```tsx
<VideoEditor files={picked} encoder={webCodecsEncoder} audio={renderOffline}
  effects={{ list: vfxEffectList, render: vfxEffects() }} library={mediaLibrary()}
  onExport={(file) => upload(file)} />
```

Without `studio` or `project` it starts with an empty 1080p project with a text, a video and an audio track. Drop files
on the bin to collect them, on the timeline to place them at the end; drag a bin item onto a lane to place it there
(or press it: it lands at the playhead). Text presets (Title, Lower third, Subtitle) add a text clip at the playhead;
the Text panel then edits its words, size, colour, alignment, placement and background box. The inspector edits the
selected clip: name, speed (rippling later clips if you like), volume, fades, opacity, scale, position (`style.x / y`:
project-pixel offset of the clip's centre from the frame centre), rotation, fit, colour label, delete.

Export opens a dialog (resolution, frame rate, format, "notify me when done") that runs `exportVideo` from
`march/studio/render` with the `encoder` / `recorder` / `audio` you pass; close it and the export goes on in the
background, its progress in the top bar.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `studio` / `project` | `Studio` / `Project` | a new 1080p project | the session edited, or the project to start one with |
| `transport` | `Transport` | its own | play clock shared with your own parts |
| `files` | `(File \| Blob)[]` | | opened on mount (`openInEditor`): into the bin and onto the timeline |
| `library` | `{ pick(opts) }` | | media-library's `mediaLibrary()`: a "From library" button |
| `effects` | `{ list(), render? }` / `false` | | the Effects panel's list and the runner (`vfxEffects()` of march/studio/vfx); absent: no panel |
| `effectsPanel` | boolean | `true` | `false`: the effects still draw, without the Effects panel |
| `encoder`, `recorder`, `audio` | | | handed to `exportVideo` |
| `reframe` | `(project, aspect) => Project` | | AI reframing on an aspect change; absent: only the canvas size changes |
| `textPresets` | `TextPreset[]` | Title, Lower third, Subtitle | `{ id, label, text, duration?, style \| (project) => style }` |
| `formats` | `ExportFormat[]` | WebM, MP4 | `{ id, label, mimeType, ext }` |
| `panel` / `onPanelChange` | string | `"media"` | the side panel shown |
| `split` | 0–1 | `0.56` | the monitor's share of the split |
| `compactWidth` | px | `720` | below it: bottom sheet, no track headers |
| `ripple` | boolean | `true` | speed changes move later clips at first |
| `imageDuration` | s | `5` | length of a placed image |
| `thumbnail` | `(media) => url` | images: their src | bin and filmstrip pictures |
| `keymap` | `Partial<Record<EditorAction, string \| false>>` | `EDITOR_KEYS` | Space, mod+z, mod+shift+z, mod+e, mod+s |
| `panels` | `{ id, label, icon?, content(api) }[]` | | extra side panels |
| `topStart`, `topEnd` | node / `(api) => node` | | top bar slots |
| `viewerProps`, `timelineProps` | partial props | | handed to VideoViewer / MediaTimeline |
| `media`, `text`, `inspector`, `export`, `aspect`, `versions`, `file`, `topBar` | boolean | `true` | parts on / off |
| `onReady(api)` | | | `{ studio, transport, timeline, viewer, open, addText, setAspect, openExport, panel, setPanel, root }` |
| `onAspectChange`, `onExport(file)`, `onChange(op)` | | | events |
| `labels` | object | translated | every text, and `announce(kind, detail)` |
| `motion` | `false` / `"none"` | | no motion here or in the parts (reduced motion too) |
| `motions` | `{ panel?, feedback?, done? }` | | panel switch `(panel, dir)`, toolbar pop and export done `(el)`; each replaceable or `false` |
| `class` | class value | | on the root (`m-ve`) |

```tsx
<VideoEditor project={p} topBar={false} effects={false} versions={false}
  panels={[{ id: "stickers", label: "Stickers", content: (api) => <StickerGrid onPick={(s) => api.studio.do("addClip", s)} /> }]}
  motions={{ panel: false, feedback: (el) => play(el, [{ opacity: 0.5 }, { opacity: 1 }], { duration: 200 }) }}
  labels={{ export: "Share", exportTitle: "Share your video" }} />
```

## Accessibility

A `region` named "Video editor" with `aria-keyshortcuts`: while focus is inside, Space plays / pauses (not on a
button or a slider), Ctrl / ⌘+Z undoes, +Shift+Z redoes, Ctrl / ⌘+E opens Export, Ctrl / ⌘+S saves a version; the
monitor and the timeline keep their own keys. Undo / redo disable themselves when there is nothing to do. The bin is a
`list`; each item is a button named with its name and length that adds it at the playhead (dragging is never the only
way). Every field is a labelled March control; the aspect switch, fit, alignment and colour labels are radio groups
(Segmented). A polite live region announces adds, removals, undo, aspect changes and the end of an export; export
errors are an `alert`. In a right-to-left page the drop time follows the timeline's direction. Reduced motion (or
`motion={false}`): no panel slide, toolbar pop or tile lift.

## Composed of

VideoViewer (program monitor), MediaTimeline (timeline), Splitter (the resizable split), Tabs (side panels), Drawer
(bottom sheet on phones), Dialog (export), Toolbar with TextInput, IconButton, Segmented, Menu and Button (top bar),
Slider, NumberInput, Toggle, Textarea, ColorInput and Segmented (inspector and text), Progress (export), Picture (bin
thumbnails), Empty (empty states); the drag (`draggable`, `dragGhost`) and dropzone behaviors, the motion engine
(`play`) and `march/studio` with `march/studio/render` (`exportVideo`, `openInEditor`).
