# DataExportRequest

The "download my data" part of a privacy page (KVKK / GDPR right of access and portability). People pick what to
include (categories with their sizes, all of them by default; a `required` one cannot be left out) and the format
(JSON, CSV, an HTML archive to browse offline), then Request. The request then moves through its states:
**requested** and **preparing** (a progress bar, or "this usually takes about N hours" while there is no progress),
**ready** (Download, "Available until 4 Jan" with a countdown), and **expired** or **failed**, where the form comes
back to request again. Earlier requests are listed below it and a short legal note closes it.

It is UI only: asking, downloading and cancelling are your hooks. While a hook's promise runs its button is busy; a
rejection shows its message. The status comes from your app (`request`, live: poll it or push it) or, without it,
from what `onRequest` resolves. Expiry and the countdown read the `now` clock, so tests and demos use fixed dates.

```tsx
import { DataExportRequest } from "march/account";

let $req = null
<DataExportRequest
  categories={[
    { id: "profile", label: "Profile", size: 24_000, required: true },
    { id: "messages", label: "Messages", size: 180_000_000, hint: "Chats and group messages" },
    { id: "photos", label: "Photos and videos", size: 2_400_000_000 },
  ]}
  request={() => $req}
  history={pastRequests}
  onRequest={async (choice) => { $req = await api.requestExport(choice) }}
  onDownload={(r) => api.downloadExport(r.id)}
  legal={<p>You can ask for a copy of your data once a month (KVKK article 11).</p>} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `categories` | `ExportCategory[]` / accessor | | `{ id, label, size (bytes), hint, required }` |
| `selected` | `string[]` | all | the categories picked at first |
| `formats` | `(string \| { value, label, hint })[]` | `["json", "csv", "html"]` | the format choice (ChoicePicker); the picked one's hint is shown under it |
| `format` | `string` | the first | the format picked at first |
| `request` | `ExportRequest \| null` / accessor | | the current request from the app: `{ id, status, categories, format, requestedAt, expiresAt, progress (0–1), size, error }` |
| `history` | `ExportRequest[]` / accessor | | earlier requests, newest first; a ready one gets its own Download |
| `onRequest` | `({ categories, format }) => Promise<ExportRequest \| void>` | | Request (and Request again); busy and error from its promise |
| `onDownload` | `(request) => unknown` | | Download of a ready archive |
| `onCancel` | `(request) => unknown` | | a Cancel button while it is being prepared |
| `etaHours` | `number` | `24` | "This usually takes about N hours" |
| `legal` | node / text | | the note at the end |
| `now` | `() => Date \| number` | real time | the clock of expiry and the countdown |
| `labels` | `DataExportLabels` | translated | every text (`total(size)`, `usually(hours)`, `until(date)`, `expired(date)`, `askedOn(date)`, `status: { ready… }` …) |
| `icons` | `{ download, again, archive }` | glyphs | own icons, `false` hides one |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, status) => playback` | `rise` | how a new status comes in |
| `class` | | | |

Status: `"requested" | "preparing" | "ready" | "expired" | "failed"`. A `ready` request whose `expiresAt` has passed is
shown as expired (also the moment its countdown ends).

## Accessibility

The whole part is a `section` named "Download your data" (`labels.title`). The categories are a `fieldset` with a
legend; "Everything" is a real checkbox that turns mixed (`indeterminate`) while only some are picked. The format is a
labelled radio group. Busy buttons are `aria-busy` and cannot be pressed twice. A new status is announced politely
(LiveStatus), the progress bar is a named `progressbar` with its value, the countdown a `timer` that speaks once a
minute. Errors from your hooks show in an Alert (`role="alert"`). With reduced motion or `motion={false}` statuses
change without movement.

## Composed of

Checkbox (categories and Everything), ChoicePicker (format), Button (request, download, cancel), Progress (preparing),
Countdown (until the link expires), Badge (status), Alert (expired, failed and hook errors), LiveStatus (the spoken
status).
