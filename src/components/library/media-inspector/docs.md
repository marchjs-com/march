# MediaInspector

The "stats" panel of a playing video or audio: a header with the codec chip, the resolution and the live frame rate;
tiles of numbers that roll as they change (estimated bitrate, frames per second, dropped / total frames, seconds
buffered ahead, speed, network and ready state, stalls, audio latency, volume); live graphs of the buffer, the bitrate,
dropped frames and the audio latency; the buffered ranges as a bar under the playhead; Copy as JSON. As an overlay it
is the translucent "stats for nerds" layer over the video, shown and hidden with Shift+I.

```tsx
import { MediaInspector, mediaPanel } from "march/library";
import { Debugger } from "march/ui";

<div class="player">                      {/* position: relative */}
  <video ref={(v) => $video = v} src={url} controls />
  <MediaInspector media={() => $video} variant="overlay" />
</div>
<MediaInspector media={() => $video} fields={["resolution", "bitrate", "fps", "buffer"]} graphs={["buffer", "bitrate"]} />
<Debugger panels={[mediaPanel(() => $video)]} sections={["media", "output"]} />
```

- **What it reads**: a `<video>` / `<audio>`, a MediaPlayer (anything with `element()`: the inspector moves to its new
  element when it changes), or a function giving one. The numbers come from `mediaStats` (march/media-tools/stats),
  sampled every `interval` ms on the motion engine's clock; pass `stats` to show stats you already sample.
- **Codec and container** come from the source's type (`<source type>`, or `sampler.type`: a recorder's `mimeType`,
  a File's `type`). **Bitrate** is an estimate: the file's size (`sampler.bytes`, or the network's Resource Timing entry
  for an http URL) over its duration; the tile says "estimate". **Frames per second** counts the frames presented
  (the video's frame callback where there is one, else the playback quality counts). **Audio latency** is the
  `baseLatency + outputLatency` of `sampler.audioContext` when the element plays through Web Audio; otherwise "n/a".
- **Your look**: `fields` (which tiles, in which order), `graphs` (which graphs, or false), `header`, `ranges`, `copy`
  (each can be turned off), `labels` (every text), `motion` (false: numbers swap and graphs jump; reduced motion does the
  same).
- **Overlay**: its parent must be positioned (`position: relative`). `hotkey` (default "shift+i", false: none), `open`,
  `onOpenChange`; the close button hides it.

## Props

| Prop | |
|---|---|
| `media` | The `<video>` / `<audio>`, a MediaPlayer, or a function giving one. |
| `stats` | A `mediaStats()` you already have (the inspector does not sample its own). |
| `interval` | ms between samples (default 250). |
| `sampler` | `{ type, bytes, audioContext, describe, history }` for the sampler. |
| `variant` | `panel` (default) or `overlay`. |
| `hotkey` | Overlay: the key that shows / hides it (default `shift+i`; false: none). |
| `open` / `onOpenChange` | Overlay: shown (default true). |
| `fields` | The tiles, in order: `resolution`, `rendered`, `codec`, `container`, `bitrate`, `fps`, `frames`, `buffer`, `rate`, `time`, `network`, `ready`, `stalls`, `latency`, `volume`. |
| `graphs` | The live graphs, in order: `buffer`, `bitrate`, `fps`, `dropped`, `latency` (default all but fps); false: none. |
| `header` | The header (title, codec chip, resolution, fps, Copy) (default true). |
| `ranges` | The buffered ranges bar (default true). |
| `copy` | Copy as JSON (default true). |
| `motion` | Rolling numbers and gliding graphs (default true). |
| `labels` | Every text (`title`, `bitrate`, `estimate`, `na`, the state names…). |
| `class` | Extra classes on the root. |

`mediaPanel(media, opts)` returns `{ id: "media", title, body }` for the Debugger's `panels` (opts: the inspector's
props plus `id` and `title`). `mediaStats(media, opts)` gives the signals by themselves: `resolution()`, `codec()`,
`bitrate()`, `fps()`, `bufferAhead()`, `buffered()`, `stalls()`, `audioLatency()`, `history.buffer()`… and
`snapshot()` (plain JSON); `describeType(mime)` names the container and codecs.

## Accessibility

The root is a labelled region; the numbers are text (a rolling number gives screen readers its full value once, never
the moving digits); each graph is an image with a summary of its values; the buffered bar is an image whose name lists
the ranges ("Buffered 0:00–0:12 of 0:30"); Copy and Close are labelled buttons. The overlay's key is listed by the
hotkey manager (help screens). Reduced motion stops the rolling and the gliding.

## Composed of

StatTile (the tiles), CountRoll (rolling numbers), Sparkline (the live graphs), Badge (the codec chip), CopyButton (Copy
as JSON), IconButton (closing the overlay).
