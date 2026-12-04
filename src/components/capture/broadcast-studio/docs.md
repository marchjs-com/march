# BroadcastStudio

A live production desk in the browser. Sources (cameras, a shared screen, guests who join over WebRTC, your own media)
are arranged by scenes: solo, picture-in-picture, side by side, a grid of everyone, a virtual set where the keyed
presenter stands in front of your background. A Preview monitor shows the next scene and a Program monitor what goes
out; the scene strip has live thumbnails, number keys pick a scene and Take moves it to Program with a cut, a fade or
any march/vfx transition. Overlays sit above every scene: a lower third that slides in, a logo, a ticker. Record the
program, keep a replay buffer ("Save replay" keeps the last seconds) and Go live: the program stream goes to your own
streaming hook with the destinations you switched on (an RTMP or WebRTC server is yours; March has no server). A
teleprompter tab, per-source microphone meters and mutes, guests with remove. Nothing asks for a device until Start,
and "Use demo" draws every source, so the studio always works.

```tsx
import { videoFx } from "march/vfx";
import { chromaKey } from "march/vfx/filters/chroma-key";
import { slide } from "march/vfx/transitions/slide";
<BroadcastStudio videoFx={videoFx} keyer={chromaKey({ bg: "input", background: "set" })} set={backdrop}
  transitions={[{ id: "slide", label: "Slide", transition: slide() }]} script={script}
  destinations={[{ id: "yt", name: "Video site", url: "rtmp://…" }]} onGoLive={(stream, to) => myServer.publish(stream, to)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `sources` | `{ id, name, kind?, input }[]` | a camera and a screen | `input`: `"camera"` `"screen"` `"demo"` MediaStream `<video>` `<canvas>` `<img>` |
| `scenes` | `{ id, name, layout, sources }[]` | from the sources | `layout`: `solo` `pip` `side` `grid` `set`; `sources: ["*"]` = every camera and guest |
| `demo` | boolean | `false` | start with every input drawn |
| `videoFx` | march/vfx `videoFx` | | enables vfx transitions and the keyer |
| `transitions` | `{ id, label, transition }[]` | Cut, Fade | more for the picker |
| `duration` | ms | `600` | transition length |
| `keyer`, `set` | VideoFilter, picture | | the virtual set (`chromaKey`, its `background` input is `"set"`) |
| `room`, `iceServers` | SignalTransport, RTCIceServer[] | | guests join (march/capture/peer) |
| `script` | string | | the Prompter tab |
| `lowerThird`, `logo`, `ticker` | `{ name, title }`, text or picture, text | | overlays (switched on when given) |
| `destinations` | `{ id, name, url?, on? }[]` | | the Output tab's switches |
| `onGoLive` | `(stream, destinations) => stop` | | shows Go live |
| `onRecording` | `(file, { duration }) => void` | | Record / Stop recording |
| `replaySeconds`, `onReplay` | number, `(clip) => void` | `30` | Save replay (the buffer runs only with `onReplay`) |
| `onProgramChange` | `(sceneId) => void` | | |
| `width`, `height` | px | `1280`, `720` | |
| `title` | string | "Broadcast studio" | |
| `nameTags` | boolean | `true` | names under people |
| `panel` | boolean / tab ids | `true` | `sources` `overlays` `guests` `prompter` `output` |
| `previewMonitor` | boolean | `true` | `false`: a press on a scene takes it |
| `keys`, `motion`, `labels`, `class` | | | |

`studioLayers(layout, pictures, { aspect, names, rtl, keyer, set })` gives a layout's compositor layers.

## Accessibility

A region named "Broadcast studio". The scenes are a listbox (the preview scene selected, the program one
`aria-current`); 1–9 put a scene in Preview, Shift+1–9 cut it to Program, Enter takes, R records. The program monitor
is an image named "Program"; LIVE and REC are status pills with their running time; taking a scene, going live and
saved recordings are announced politely. Every control is a named March control; layouts mirror right to left.
Reduced motion turns transitions into a short fade and stops the lower third's slide and the ticker's scroll.

## Composed of

Tabs, Button, IconButton, Segmented, Toggle, TextInput, LevelMeter, Badge, StatusDot, Teleprompter
