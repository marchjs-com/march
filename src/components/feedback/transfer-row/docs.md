# TransferRow

One file on its way up or down: a thumbnail (or its kind's icon), the name, a progress bar, "12 MB of 40 MB · 3.2 MB/s
· 0:12 left", a state badge and the buttons the state allows (pause ⇄ resume, cancel, retry, remove). When it is done a
check pops on the thumbnail. It reads a task-like object whose fields are values or accessors, so an upload task of
`march/managers/upload` fits as it is; UploadQueue is a list of these.

```tsx
<TransferRow task={uploads().upload(file)} />
<TransferRow task={{ name: "lecture.mp4", kind: "video", state: $state, progress: $p, loaded: $got, total: size, speed: $bps, eta: $left }}
  direction="down" onPause={pause} onResume={resume} onCancel={stop} />
<TransferRow task={task} variant="compact" badge={false} actions={["cancel"]} doneMotion="fade" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `task` | `{ name, kind?, thumb?, state, progress?, loaded?, total?, speed?, eta?, error?, pause?(), resume?(), cancel?(), retry?() }` | — | each field a value or an accessor; `state`: queued, uploading, downloading, paused, done, error, canceled; `progress` 0..1 (else loaded / total); `speed` bytes/s; `eta` seconds |
| `direction` | `up` `down` | `up` | the arrow beside the numbers, the progress bar's name |
| `variant` | `row` `compact` | `row` | compact: one line with a thin bar, no numbers line |
| `thumb` | `false`, node, `() => node` | the task's image or its kind's icon | |
| `kindIcons` | `{ image, video, audio, file }` | image / film / music / file | icon, text or node per kind |
| `badge` | boolean / `(state) => node` | `true` | the state badge |
| `meta` | boolean / `(task) => node` | `true` | the numbers line (a failure shows its message there) |
| `directionIcon` | `false`, icon, node | ↑ / ↓ | |
| `actions` | boolean / list of `pause` `resume` `cancel` `retry` `remove` | `true` | which buttons may show; each shows only when its state fits and it has a handler |
| `icons` | `{ pause, resume, cancel, retry, remove }` | pause / play / x / refresh / trash | own button icons |
| `onPause` `onResume` `onCancel` `onRetry` | `() => void` | `task.pause()`… | called instead of the task's own method |
| `onRemove` | `() => void` | — | the remove button shows only with it |
| `doneMotion` | `pop` `fade` `false` / `(el) => …` | `pop` | the check (✕ on failure) that appears on the thumbnail |
| `motion` | `false` / `"none"` | on | turns the row's motion off (reduced motion does too) |
| `labels` | `{ queued, uploading, downloading, paused, done, error, canceled, pause(name), resume(name), cancel(name), retry(name), remove(name), of(loaded, total), speed(perSecond), left(time), progress(name) }` | built-in texts | every text |
| `class` | class | — | |

## Accessibility

The row is a `role="group"` named after the file. The progress bar is named "Uploading lecture.mp4" (or "Downloading …")
and carries its value; every button names its file ("Pause lecture.mp4"). Pause and resume are one button, so focus
stays on it when it turns. A failure's message is a `role="alert"`. The check on the thumbnail is decoration: the
badge says the state in words.

## Composed of

Progress (the bar), IconButton (the buttons), Badge (the state), CheckMark (the done / failed mark), OverflowText (a
long name).
