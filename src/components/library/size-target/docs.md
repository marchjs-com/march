# SizeTarget

Make a file fit a size. Drop or choose a photo, video or sound, pick a target (messaging 16 MB, e-mail 25 MB, chat image
1 MB, web image 200 KB, or type your own) and a big gauge shows the file against it: the arc fills to the file's size,
a tick marks the target, green under it and red over it. Compress runs `compressTo` from `march/media-tools/compress`
(images: quality then size; video / audio: bitrate from the duration, WebCodecs into WebM or MediaRecorder) with a live
progress ring and Cancel; the gauge glides down to the new size, images get a before / after slider and a result card
shows the saving with Download and, given a `library`, Save to library.

```tsx
<SizeTarget />
<SizeTarget file={photo} target="chat-image" library={mediaLibrary()} onDone={(r) => send(r.blob)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `file` | Blob / File | — | a file to start with |
| `targets` | `SizeTargetPreset[]` | `TARGETS` | `{ id, label, bytes, kinds? }`; `bytes: null` is the custom size |
| `target` | preset id | the first one smaller than the file | |
| `customBytes` | bytes | 5 MB | start of the custom size |
| `accept` | string | `"image/*,video/*,audio/*"` | |
| `prefer` | `"quality"`, `"speed"` | `"quality"` | |
| `maxWidth`, `maxHeight` | px | — | never upscaled |
| `library` | `{ add(blob, meta) }` | — | shows Save to library (a MediaLibrary from `march/media-lib`) |
| `compare` | boolean | `true` | before / after slider for images |
| `download` | boolean | `true` | Download button |
| `compress` | `(blob, opts) => Promise<CompressResult>` | `compressTo` | run it elsewhere (server, worker, tests) |
| `options` | `Partial<CompressOptions>` | — | codecs, image codec, transcoder… |
| `motion` | `false`, `"none"` | the gauge glides | |
| `onDone`, `onError` | callbacks | — | |
| `labels` | `{ title, drop, target, custom, customUnit, compress, again, cancel, working, gauge, of, fits, over, before, after, result, download, save, saved, smaller(pct), empty, quality, bitrate, passes }` | built-in texts | |
| `class` | class | — | |

## Accessibility

A `role="group"` named "Compress to a size". The gauge is a `role="meter"` with the file size as its value and "1.2 MB /
1 MB" as its text; the state badge says "Fits" or "Over the target". The presets are a radio group (chips), the custom
size a number field, progress a labelled ring; errors are a `role="alert"`. The before / after slider is keyboard
operable (arrows, Home / End).

## Composed of

FileUpload (drop / choose), ChoicePicker (target chips), NumberInput (custom size), Button (compress, cancel, download,
save), ProgressRing (progress), BeforeAfter + Picture (images), Card and Badge (result); `compressTo`, `TARGETS` from
`march/media-tools/compress`.
