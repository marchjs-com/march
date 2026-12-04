# DownloadQueue

The offline library of an app: what is downloading now (progress, speed, time left; pause, resume, cancel, retry) and
what is saved on this device (poster, size, date; open, remove), sorted by date, name or size. A quota bar shows the
media saved and the storage left, with a "Persisted" badge or a Make persistent button that asks the browser not to
clear the files under pressure; an empty state says what will appear. It reads the OfflineManager
(`march/managers/offline`), so OfflineButtons anywhere in the app fill it. Every line is a TransferRow, the same row
UploadQueue uses.

```tsx
import { DownloadQueue } from "march/library";

<DownloadQueue onOpen={(item) => player.open(item.url)} clearButton />
<DownloadQueue group="Season 1" sort="name" quota={false} labels={{ title: "Episodes on this device" }} />
```

## Props

| Prop | |
|---|---|
| `manager` | An OfflineManager of your own (default `offline()`). |
| `group` | Only the items of this group (a series, a playlist). |
| `sort` / `sorter` | Order of the saved items: `newest` (default), `oldest`, `name`, `size`; a signal stays in sync. `sorter={false}` hides the control (it shows from two items on). |
| `header` | The title and count: `false` hides them, a node replaces them. |
| `quota` / `limit` / `persistButton` | The quota bar (`false` hides it), the bytes it counts against (default the manager's `maxBytes`, else the storage quota), the Make persistent button (`false` hides it). |
| `clearButton` | A Remove all button under the list. |
| `empty` | Own empty state (a node), or `false` for none. |
| `onOpen(item)` | Opens a saved item: the poster becomes a play button. |
| `onRemove(url)` | After an item is removed. |
| `row` | Props for every TransferRow: `variant` ("compact"), `actions`, `badge`, `meta`, `doneMotion`, `labels`… |
| `motion` | `false` / "none" stops the rows' motion (reduced motion too). |
| `labels` | Every text: `title`, `downloading`, `saved`, `sort`, `newest`, `name`, `size`, `quota(media, free, used, total)`, `persisted`, `persist`, `persistHint`, `emptyTitle`, `empty`, `clear`, `open(name)`, `count(saved, running)`. |

## Accessibility

- A region named "Downloads"; the count beside the title is a polite live region. Running and saved downloads are two
  lists with their own headings.
- Each line is a TransferRow: a group named by the file, a labelled progress bar, buttons named with the file ("Pause
  Song.wav"); a failure is announced as an alert.
- The quota bar is a progressbar with its value as text ("1.2 GB / 4 GB"); the persist button explains itself in its
  title.

## Composed of

TransferRow (each line), Progress (quota bar), Empty (empty state), Badge (persisted), Button (persist, remove all,
open), Segmented (sort).
