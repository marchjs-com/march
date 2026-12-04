`TransferRow` shows one file on its way up or down: a thumbnail (or its kind's icon), the name, a progress bar, a
numbers line such as "12 MB of 40 MB · 3.2 MB/s · 0:12 left", a state badge, and only the buttons its state allows
(pause or resume, cancel, retry, remove). When the transfer finishes a check pops on the thumbnail; a failure shows a
cross and its message. It reads a task-like object whose fields are plain values or accessors, so an upload task from
`march/managers/upload` fits as it is, and a download you track yourself fits too. `UploadQueue` and `DownloadQueue`
(march/library) are lists of these rows.

## When to use

- One upload or download that people should be able to follow and control: **TransferRow**.
- Many uploads at once with a summary and "pause all": **UploadQueue** (it draws a TransferRow per file).
- Saved media for offline with a quota bar: **DownloadQueue**.
- Progress with no file behind it (a build, an import): **Progress** or **ProgressRing**.

## How it works

Every field of `task` may be a value or an accessor: `name`, `kind` (image, video, audio; anything else is a file),
`thumb`, `state` (queued, uploading, downloading, paused, done, error, canceled), `progress` 0..1 (else `loaded /
total`), `speed` in bytes per second, `eta` in seconds and `error`. The buttons call `onPause`, `onResume`, `onCancel`,
`onRetry` when given, else the task's own `pause()`, `resume()`, `cancel()`, `retry()`; a button shows only when its
state fits and something handles it. `variant="compact"` is one line with a thin bar. Every part can be replaced or
turned off (`thumb`, `badge`, `meta`, `directionIcon`, `actions`, `icons`, `kindIcons`), every text comes through
`labels`, and `doneMotion` / `motion` choose or stop the motion.

## Example

```tsx
import { TransferRow } from "march/ui";
import { upload } from "march/managers/upload";
import { memoryAdapter } from "march/media-lib/storage";

const to = memoryAdapter();

function Uploader(props: { file: File }) {
  // the task's fields are accessors: the row follows them as the upload moves
  const task = upload(props.file, { to, key: `media/${props.file.name}` });
  return <TransferRow task={task} onRemove={() => task.cancel()} />;
}

// a download you track yourself: plain signals work as well
let $p = 0, $state = "downloading";
<TransferRow direction="down" variant="compact"
  task={{ name: "lecture.mp4", kind: "video", state: () => $state, progress: () => $p }}
  onCancel={() => ($state = "canceled")} />;
```

## Accessibility and keyboard

The row is a `role="group"` named after the file. The progress bar is named "Uploading lecture.mp4" (or
"Downloading …") and carries its value. Every button names its file ("Pause lecture.mp4"); pause and resume are one
button, so focus stays on it when it turns. A failure's message is announced as an alert. The check on the thumbnail
is decoration: the badge says the state in words.

## Common mistakes

- Passing a number where the value changes: pass an accessor (`() => $p`), or the row stays where it started.
- Expecting a remove button without `onRemove`: removing is your list's job, so the button appears only with it.
- Hiding the badge and the numbers line at once: then only colour and the bar say the state; keep one of them.
