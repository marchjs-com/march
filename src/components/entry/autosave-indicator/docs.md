# AutosaveIndicator

The small status line of a document that saves itself — a note, a form draft, a settings page without a Save button.
It shows nothing until something changes, then "Unsaved changes", "Saving…" with a spinner, "Saved · 2 minutes ago"
(a live relative time; the clock can be injected), "Couldn't save" with a Retry button, or "Offline · changes queued".
Drive it with a `status` prop from your own saving code, or with the `autosave()` helper exported next to it: it
watches a value, saves it after a pause in typing (debounced through march/managers/rate), keeps the last error,
retries, waits while offline and saves at once when the page is hidden. One state cross-fades into the next.

```tsx
import { AutosaveIndicator, autosave } from "march/entry";

let $text = note.body
const saving = autosave(() => $text, (body) => api.saveNote(note.id, body), { delay: 800 })
<Textarea bind:value={$text} />
<AutosaveIndicator autosave={saving} />

// or from your own code
<AutosaveIndicator status={$state} savedAt={$savedAt} error={$error} onRetry={save} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `status` | `idle` · `dirty` · `saving` · `saved` · `error` · `offline` | `idle` | the state (ignored with `autosave`) |
| `savedAt` | `Date` · epoch ms | | when the last save finished |
| `error` | `unknown` | | the last error; its message is the tooltip of "Couldn't save" |
| `onRetry` | `() => void` | | shows Retry in the error state |
| `autosave` | `Autosave` | | an `autosave()` state: status, savedAt, error and retry come from it |
| `now` | `() => Date \| number` | `Date.now` | the clock for "2 minutes ago" (a signal in tests and previews) |
| `compact` | `boolean` | `false` | only the icon; the text is the tooltip and is read by screen readers |
| `announce` | `boolean` | `true` | say saved, error and offline politely |
| `icons` | `{ dirty, saving, saved, error, offline }` | dot, spinner, ✓, !, cloud | own icons, `false` for none |
| `labels` | `{ idle, dirty, saving, saved(ago, date), justNow, error(err), retry, offline }` | translated | every text |
| `motion` | `fade` · `none` · `false` · `(el, status) => playback` | `fade` | how one state gives way to the next |
| `class` | | | |

## autosave(value, save, options)

`autosave(() => value, (value) => Promise, { delay = 1000, maxWait, equals = Object.is, online, now, flushOnHide = true })`
returns `{ status, savedAt, error, pending, flush(), retry(), dispose() }` (the first five reactive). The first value
counts as saved; a change makes it `dirty` and saves after `delay` ms of quiet (`maxWait`: at least this often while
typing goes on). A value typed while a save runs is saved after it. A failed save keeps its error until `retry()` or
the next good save. While `online()` is false (default: the viewport manager) a change waits as `offline` and saves
when the network is back. `flush()` saves now; the page being hidden or left does it too. It stops with its owner or
with `dispose()`.

## Accessibility

The visible line is plain text with an icon that is hidden from screen readers. A separate polite live region says
only the outcomes ("Saved", "Couldn't save", "Offline · changes queued"), never every keystroke or the ticking time.
Retry is a real Button. In `compact` mode the text stays for screen readers and becomes the tooltip. State is never
shown by colour alone: each one has its own text and icon. With reduced motion or `motion={false}` the states swap
without a fade.

## Composed of

Spinner (saving), Button (Retry), LiveStatus (the announcements). The helper uses march/managers/rate (debounce) and
march/managers/viewport (online).
