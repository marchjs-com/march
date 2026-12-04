# ShareOutputs

One picture or video, every size it gets shared in, at once. Each size is a live tile that shows its own crop, grouped
as stories, posts, covers, video and sending; drag the focal point on the source and every crop glides after it. Pick
cover, contain (bars) or blur-fill (a blurred copy behind), turn on the safe areas to see what an app's own buttons
cover, then one "Create all" button renders every chosen size with a ring per output. The results can be downloaded,
shared through the system share sheet (files, Web Share level 2) or saved back to the media library with the source as
attribution. The rendering is `march/media-lib/share` (canvas for images, canvas + MediaRecorder for videos).

```tsx
<ShareOutputs source={blob} library={mediaLibrary()} bind:selected={$ids} bind:focus={$focus} onDone={(outs) => console.log(outs)} />
const outs = await renderOutputs(blob, ["story", "post-square"], { focus: { x: 0.4, y: 0.3 }, mode: "blur-fill" })
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | Blob / File, `<img>`, `<video>`, `<canvas>` or `{ asset, library }` | — | the picture or video |
| `library` | `MediaLibrary` | — | adds "Choose from library" (`pick`) and "Save to library" (`add`, with `source: { from: "share-outputs", id }`) |
| `templates` | `(string \| ShareTemplate)[]` | every built-in one | ids of `SHARE_TEMPLATES` and / or your own (`defineShareTemplate`) |
| `selected` / `bind:selected` | `string[]` | story, square, portrait, wide cover | the chosen template ids |
| `focus` / `bind:focus` | `{ x, y }` (0–1) | `{ x: .5, y: .5 }` | the point every crop keeps in view |
| `mode` / `bind:mode` | `"cover" \| "contain" \| "blur-fill"` | `"cover"` | |
| `safeArea` / `bind:safeArea` | boolean | `false` | hatched edges where an app's own buttons sit (story, short video) |
| `background` | CSS color | black | the bars of contain |
| `trim` | `[start, end]` seconds | whole video | |
| `encoder` | `ShareEncoder` | MediaRecorder | records the video outputs (the codec module plugs in here) |
| `shareText` | `{ title, text }` | — | for the share sheet |
| `onDone` | `(outputs) => void` | — | after Create all |
| `onSave` | `(asset, output) => void` | — | after Save to library |
| `labels` | `ShareOutputsLabels` | — | own texts; `create` takes `{0}` for the count, `part` for the part number |
| `motion` | `false` or `{ reflow, glide, results }` | on | each `false` or replaced: `reflow(tiles, change)`, `glide: { stiffness, damping }`, `results: "rise" \| "pop" \| "fade" \| "slide" \| (el, i) => …` |
| `class` | class value | — | on the root (`m-share`) |

Module `march/media-lib/share`: `SHARE_TEMPLATES` (story 9:16 with 15 s parts, square / portrait / landscape posts, pin
2:3, wide cover, video thumbnail, profile banner, page cover, short video ≤60 s, long video, messaging ≤16 MB, e-mail
≤25 MB), `defineShareTemplate`, `fitCrop(src, dst, { focus, mode })` → the source rect, `placeRect`, `outputSize`,
`segmentsOf`, `renderOutputs(source, templates, { focus, mode, background, onProgress, signal, trim, encoder })`,
`shareFiles(outputs, { title, text })` ("shared" / "canceled" / "downloaded"), `downloadOutput`, `outputName`,
`sourcePreview`, `recorderType`.

```ts
const poster = defineShareTemplate({ id: "poster", label: "Poster", width: 2480, height: 3508, format: "image/png" })
<ShareOutputs source={file} templates={["story", "pin", poster]} mode="blur-fill" motion={{ reflow: false, results: "pop" }} />
```

## Accessibility

The source is a focusable group ("focal point") whose label says where the point is; the arrow keys move it by 1 %
(Shift: 10 %), Home centers it. The tiles are toggle buttons (`aria-pressed`) in labelled groups, one Tab stop with
arrow keys between them. The progress rings are labelled with their size; results are a list with named download,
share and save buttons; an error is announced (`role="alert"`). Reduced motion (or `motion={false}`) keeps every
animation still.

## Composed of

Card (the frame), Button (Choose from library, Create all, Cancel, Share all), ChoicePicker (fit mode), IconButton
(safe areas, download, share, save), ProgressRing (one per output), Badge (file size, video length), Media (results);
the drag behavior's `track` (focal point), roving focus (tiles), the motion engine (spring `track`, FLIP, `play`).
