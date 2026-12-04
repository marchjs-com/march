# OfflineButton

A download-for-offline toggle for any media URL: a video, a podcast episode, a song, a lesson. Idle it shows a cloud
with an arrow; pressed, a ring fills around the icon while the file downloads (press again to pause, once more to
resume); when the file is saved the ring closes and a check is drawn. Long press, right click or the context-menu key
open a menu with pause, resume, cancel, retry or remove. It runs on the OfflineManager (`march/managers/offline`), so
every button and every DownloadQueue for the same URL shows the same download, and a saved file plays offline through
the app's service worker (`offlineMediaHandler`) or `offline().objectUrl(url)`.

```tsx
import { OfflineButton } from "march/library";

<OfflineButton src="/media/talk.mp4" title="Keynote" poster="/media/talk.jpg" />
<OfflineButton src={episode.url} title={episode.title} variant="chip" size="sm" group="Season 1" />
<OfflineButton src={song.url} variant="button" labels={{ download: "Save offline" }} motion={false} />
```

## Props

| Prop | |
|---|---|
| `src` | The media URL (required). Saved under its absolute URL. |
| `title` / `poster` / `group` | Kept with the saved item (lists, DownloadQueue). `title` also names the button. |
| `bytes` | Size when known: the quota guard checks it before the download starts. |
| `variant` | `icon` (default, round) · `button` (icon and text) · `chip` (small pill). |
| `size` | `sm` · `md` (default) · `lg`. |
| `color` | Ring color token (default primary; danger on an error). |
| `percent` | Show the percent as the text of button / chip while downloading (default true). |
| `menu` / `menuItems` / `holdMs` | The long-press / right-click menu: off with `false`, own entries at its end, hold time (default 500 ms). |
| `labels` | Every text: `download`, `queued`, `downloading`, `paused`, `done`, `error`, `pause`, `resume`, `cancel`, `retry`, `remove`, `options`, and `announce` (per phase, or `false`). |
| `icons` | Own icons: `download`, `pause`, `resume`, `retry`, `done` (an icon, text, node or `false`). |
| `motion` | `false` / "none": no animation. `{ swap, done, draw }`: the arriving icon, the ring closing when done (keyframes or `(el) => …`, `false` off), drawing the check (default true). Reduced motion turns them off. |
| `manager` | An OfflineManager of your own (default `offline()`). |
| `disabled` | Cannot be pressed. |
| `onSave(task)` / `onPhase(phase)` / `onRemove(url)` | A download started here, the phase changed, the file was removed from the menu. |

The phases: `idle` → `queued` → `downloading` ⇄ `paused` → `done`, or `error` (press to retry).

### Demo media and the network

The site's demos generate their media in the page (a clip recorded from a canvas, a synthesized WAV) and use
`configureOffline({ fetcher: simulatedFetcher((url) => blobs.get(url), { bytesPerSecond: 300_000 }) })`: the fetcher
streams the Blob in chunks at that speed and answers Range requests with 206, so progress, pause and resume behave as
over a real network. An app leaves `fetcher` unset (the platform fetch) or passes its own (signed URLs, headers).

## Accessibility

- A real button. Its name tells the state, the title, the percent and what a press does ("Downloading: Keynote, 42%.
  Pause"); `aria-haspopup="menu"` and `aria-expanded` follow the menu.
- State changes are announced politely through the announcer ("Download started", "Downloaded for offline use"…);
  `labels.announce` replaces or silences them.
- The menu opens with a long press, a right click, Shift+F10 or the context-menu key, and on a press when the file is
  saved; arrows move in it, Escape closes it and focus returns to the button.
- Pause shows on hover and keyboard focus while downloading, so the action is visible before the press.
- Reduced motion: the icon changes at once, the ring does not animate.

## Composed of

IconButton (icon variant), Button (button and chip), ProgressRing (the ring), CheckMark (the done check), Menu (its
panel).
