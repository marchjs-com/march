# ScreenRecorder

Record the screen, a window or a tab with your camera in a bubble and your voice, the way a quick explainer video is
made. Pick what to record (screen, screen + camera, camera), the microphone (a level shows it works), the bubble's
corner and shape. Start asks for the screen, the camera and the microphone only then, counts down 3-2-1 and records
the mixed picture (march/capture/compose) with March's one recorder (march/capture/record). While recording a glass
bar shows the time, pause / resume, mute, a button that moves the bubble to the next corner and Stop. After Stop the
take plays back with Download, Save (`onSave`), Edit (`onEdit` hands it to an editor) and Record again. A page that
blocks screen sharing, a refusal or a browser without it shows the message and "Use demo" (a drawn app window and a
drawn presenter), so the component always works.

```tsx
<ScreenRecorder onSave={(file, meta) => upload(file, meta)} onEdit={(file) => openEditor(file)} maxDuration={300} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `screen`, `camera` | `"device"` `"demo"` MediaStream `<video>` `<canvas>` | `"device"` | the device starts on Start; `"demo"` is drawn |
| `what` / `choices` | `"screen"` `"screen-camera"` `"camera"` / list | `"screen-camera"` / all three | the picker |
| `mic` | boolean | `true` | record the microphone |
| `systemAudio` | boolean | `false` | the tab's / system sound where the browser offers it |
| `corner` | `"top-start"` `"top-end"` `"bottom-start"` `"bottom-end"` | `"bottom-end"` | the bubble (mirrors right to left) |
| `shape` | `"circle"` `"rounded"` | `"circle"` | |
| `bubbleSize` | `0.1`–`0.4` | `0.2` | of the width |
| `countdown` | seconds | `3` | `0`: none |
| `maxDuration` | seconds | | stops by itself |
| `width`, `height` | px | `1280`, `720` | the output |
| `onStart`, `onStop(file, meta)` | | | `meta`: `{ what, duration, width, height, mimeType, mic }` |
| `onSave`, `onEdit` | `(file, meta) => void` | | show Save / Edit |
| `download` / `fileName` | boolean / string | `true` / `"recording"` | the Download link |
| `options`, `meter`, `demo`, `keys` | boolean | `true` | parts and keys off |
| `motion` | `false` / `"none"` | | no pop-ins |
| `labels` | object | translated | every text |
| `class` | class value | | |

`recorderLayers({ what, screen, camera, corner, shape, size, aspect })` gives the compositor layers for your own mixer.

## Accessibility

A region named "Screen recorder". The choices are radio groups and a switch with names; the bar while recording is a
toolbar with a timer (its name says recording / paused and the time), pause (`aria-pressed`), mute, move and Stop.
P pauses, Escape stops (also during the countdown). Starting, pausing and the finished take are announced politely; a
source that cannot start is an alert with the browser-independent message. Reduced motion removes the pop-ins.

## Composed of

Segmented, Toggle, Button, IconButton, CountdownOverlay, Media, LevelMeter
