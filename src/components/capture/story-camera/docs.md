# StoryCamera

A full-screen vertical (9:16) story camera: a phone-shaped frame on a wide screen, full bleed on a phone. Tap the
shutter for a photo, hold it for a video; release and hold again to add clips (each leaves a tick on the ring, the
undo button drops the last one, Next ends the story; it stops by itself at `maxDuration`). While holding, sliding the
finger up zooms in (pinching works any time; hardware zoom where the camera has it). Swiping the picture sideways
changes the look: the new filter wipes in from the edge under the finger, its name pops in and a dot row shows where
you are. A music sheet adds a song (preview, a sticker on the picture, it plays while recording). Flip (also a double
tap), flash (torch on the back camera, a white screen flash or ring light on the front), a hands-free timer. After a
take a review screen loops the photo or clip with Retake, Save and Edit (`onEdit` hands the file to an editor).
Nothing asks for the camera until a click; a page that does not allow it, a refusal or a browser without a camera
shows the message and "Use demo".

```tsx
<StoryCamera source="camera" tracks={songs} onSave={(file, meta) => upload(file, meta)} onEdit={(file, meta) => openEditor(file, meta)} onClose={close} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `"camera"` `"demo"` MediaStream `<video>` `<canvas>` | `"camera"` | camera starts on a click; the others at once (`demo`: a drawn scene) |
| `facing`, `audio` | `"user"` / `"environment"`, boolean | `"user"`, `true` | first camera; the microphone with video (left out when refused) |
| `maxDuration` | seconds | 15 | all clips together |
| `segments` | boolean | `true` | `false`: releasing ends the video |
| `filters` / `filter` | `CameraFilter[]` / id | `cameraFilters()` | `{ id, label, css?, apply?(ctx, w, h) }`; a photo has the look drawn in, a video carries `meta.filter` |
| `tracks` | `{ id, title, artist?, src?, cover?, start? }[]` | — | the music button and sheet; a track without `src` is a sticker only |
| `mode` / `modes` | `"hold"` `"photo"` `"video"` / list or `false` | `"hold"` / all three | the ModeDial under the shutter |
| `timer` | seconds or `false` | 3 | the hands-free timer button (CountdownOverlay) |
| `maxZoom` | number | 4 | software zoom; hardware zoom uses the camera's range |
| `flipButton`, `flashButton`, `zoomControl`, `filterName`, `filterDots`, `hint`, `timeReadout` | boolean | `true` | parts (gestures and keys still work without the buttons) |
| `intro` | node or `false` | title + text | the start screen's content |
| `filterNameAnimation` | `"pop"` `"none"` or `(el) => animation` | `"pop"` | e.g. `rise` or `blurIn` from march/motion/text |
| `motion` | `false` / `"none"` | — | no wipe, flip, pop (reduced motion too) |
| `fullBleed` | `"auto"` / boolean | `"auto"` | full screen under 30 rem width |
| `onSave` / `onEdit` | `(file: Blob, meta) => void` | — | the review buttons; `meta`: `{ kind, duration, filter, track, start, segments, facing, zoom }` |
| `onClose` | `() => void` | — | the × button and Escape |
| `labels` | object | `t` texts | every text: `open`, `useDemo`, `retry`, `close`, `flip`, `flash`, `timer`, `music`, `musicTitle`, `noMusic`, `preview`, `removeSong`, `undo`, `done`, `retake`, `save`, `edit`, `shutter`, `hint`, `handsFree`, `story`, `photo`, `video`, `zoom`, `filter(name)`, `clipSaved(n)`… |
| `class` | class | — | on the frame `m-scam`; parts `m-scam-view`, `-top`, `-rail`, `-time`, `-song`, `-fname`, `-dots`, `-bottom`, `-shutter`, `-ticks`, `-review`, `-sheet` |

A video is one file recorded with pauses between clips; an undone clip stays in the file and is left out of
`meta.segments` (the review skips it, the editor cuts it). The song is not mixed into the file: `meta.track` and
`meta.start` say what to put under it.

```tsx
<StoryCamera source="demo" maxDuration={30} modes={["hold", "photo"]} timer={10} filters={myLooks}
  filterNameAnimation={(el) => rise(el)} labels={{ edit: "Continue", useDemo: "Try without a camera" }} onEdit={edit} />
```

## Accessibility

A region named "Story camera" (`aria-keyshortcuts`): Space held records (a tap takes a photo), ← / → change the
look (mirrored in RTL), F flips, Escape closes. Every button has a name; flash, timer and music have `aria-pressed`.
A polite live region says what happened ("Recording", "Clip 2 kept…", "Filter: Warm", "Photo taken"); the countdown
has its own timer region. Without motion the looks switch at once, the gestures still work.

## Composed of

OverlayScope, CaptureButton, CountdownOverlay, ZoomControl, ModeDial, FocusReticle, IconButton, Button, Chip, Drawer, ListRow,
Picture.
