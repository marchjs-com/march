# UploadQueue

The upload queue on screen: a header with the summary ("3 of 5 · 42 MB/s · 0:12 left"), a thin overall bar, pause all /
resume all / cancel all / clear finished, and a TransferRow per file (thumbnail, bar, speed, time left, its own
buttons). Without `tasks` it follows the upload manager (`march/managers/upload`); with `tasks` it shows any list of
task-like objects (downloads too, with `direction="down"`). `variant="floating"` is a tray in a corner that folds into
a progress ring with the number of files left.

```tsx
import { uploads, configureUploads } from "march/managers/upload";
import { memoryAdapter } from "march/media-lib/storage";
configureUploads({ adapter: memoryAdapter(), concurrency: 2 });
for (const file of chosen) uploads().upload(file);          // from FileUpload, a drop zone, the library…
<UploadQueue />
<UploadQueue variant="floating" placement="bottom-start" bind:collapsed={$folded} />
<UploadQueue tasks={$downloads} direction="down" title="Downloads" actions={["cancelAll"]} onClear={(done) => forget(done)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `tasks` | list of task-like objects / accessor | the upload manager's queue | see TransferRow `task` |
| `variant` | `list` `compact` `floating` | `list` | compact rows; floating: a tray in a corner that folds into a ring (hidden while empty) |
| `placement` | `bottom-end` `bottom-start` `top-end` `top-start` | `bottom-end` | corner of the floating tray (logical: RTL mirrors) |
| `collapsed` / `bind:collapsed` | boolean | `false` | floating: folded into the ring |
| `onCollapsedChange` | `(collapsed) => void` | — | |
| `direction` | `up` `down` | `up` | for every row |
| `title` | text, node, `false` | "Uploads" | |
| `summary` | boolean / `(totals) => node` | `true` | totals: `{ count, done, active, failed, loaded, size, speed, eta, progress }` |
| `actions` | boolean / list of `pauseAll` `resumeAll` `cancelAll` `clearDone` | `true` | each shows only when it has something to do |
| `onClear` | `(finished) => void` | manager: forgets them | with `tasks`, "clear finished" shows only with it |
| `onRemove` | `(task) => void` | manager: forgets it | a finished row's remove button |
| `row` | `(task) => node` | a TransferRow | draw rows yourself |
| `thumbs` | boolean | `true` | thumbnails in the rows |
| `empty` | text, node, `false` | "Nothing to upload" | the list and compact looks while empty |
| `rowMotion` | `slide` `fade` `pop` `rise` `false` / `(el, dir) => …` | `slide` | rows coming and going, on the motion engine |
| `doneMotion` | `pop` `fade` `false` / `(el) => …` | `pop` | the check on a finished row |
| `motion` | `false` / `"none"` | on | all motion off (reduced motion too) |
| `labels` | `{ title, empty, region, count(done, total), speed(perSecond), left(time), status(done, total), pauseAll, resumeAll, cancelAll, clearDone, collapse, expand }` | built-in texts | |
| `rowLabels` | TransferRow `labels` | built-in texts | |
| `class` | class | — | |

`queueTotals(tasks)` (exported) gives the same totals for your own summary.

## Accessibility

The queue is a `<section>` named "Uploads" (or `labels.region`). A polite live region says "3 of 5 uploaded" when a
count changes, never on each speed sample. Every row is a named group with its own named bar and buttons (TransferRow).
The folded ring is a button named "Show uploads: 3 of 5 · …"; opening and folding move focus to the control that
undoes it.

## Composed of

TransferRow (each file), IconButton (header buttons, minimize), Progress (the overall line) and ProgressRing (the folded
tray).
