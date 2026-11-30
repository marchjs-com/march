`FileUpload` lets a person attach files: they drop them on a zone, click it to open the file chooser, or paste them.
Before a file is kept it is checked against `accept` (types) and `maxSize` (bytes) and, with `multiple`, `maxFiles`;
rejected files are listed with the reason. Kept files show as rows with a thumbnail (images) or a small player (audio),
their size and a remove button. Give it an `upload` function and each file is sent at once, with a progress bar, a
cancel button and an "Uploaded" badge; the value then becomes what your function returned (a URL, an id).

## When to use

- Attaching documents or images to a form, with or without uploading them right away: **FileUpload**.
- Letting people drop files on a larger area of your own design (a board, an editor): the `dropzone` behavior that
  FileUpload is built on.
- Choosing one avatar image with cropping: an image-specific component; FileUpload shows the file, it does not edit it.

## How it works

The component runs once. Its root is a `div.m-upload` holding a hidden `<input type="file">`, the drop zone (a
`role="button"`), an error list and a `ul` of file rows (ListRow).

- **Without `upload`** the value is the `File` (or `File[]` with `multiple`). Nothing leaves the browser; you send the
  files yourself when the form is submitted.
- **With `upload(file, { onProgress, signal })`** each accepted file starts uploading immediately. Call
  `onProgress(0.4)` or `onProgress({ loaded, total })` to move its bar; pass `signal` (an `AbortSignal`) to `fetch` so
  Cancel and remove really stop the request. When the promise resolves the row shows "Uploaded" and the resolved value
  joins the component's value; when it rejects the row shows the error text. Only finished uploads are in the value.
- Single mode keeps one file: a newly accepted file replaces the old one (its upload is aborted); a rejected file
  leaves the current one in place.
- Image and audio previews use object URLs that are revoked when a file is removed and when the component is disposed;
  running uploads are aborted on disposal too.
- A starting value that is not a File (a URL string, `{ name }` or `{ url }` objects) is listed as existing files with
  a remove button until new files are chosen.

## Props

- `value` / `bind:value` — `File | File[]` without `upload`, the upload results with it; default `null` (`[]` with
  `multiple`).
- `accept` — allowed types like the native attribute: `"image/*,.pdf"`.
- `multiple` — several files; the value becomes an array.
- `maxSize` — largest size per file in bytes (`5_000_000`).
- `maxFiles` — most files kept (only with `multiple`).
- `upload` — `(file, { onProgress, signal }) => Promise<result> | result`.
- `label` — the drop zone text (default "Drop a file here or click to choose", plural with `multiple`).
- `hint` — the small line under it; by default `accept · max 5 MB` when either is set; `false` removes it, a text or
  node replaces it.
- `preview` — `false` shows names only (no thumbnails or players).
- `removeIcon` — content of a row's remove button instead of "×".
- `labels` — every other text: `max(size)`, `uploaded`, `cancel`, `uploading(name)`, `cancelUpload(name)`,
  `remove(name)`, `typeNotAllowed(name)`, `tooLarge(name, max)`, `tooMany(max)`.
- `onError` — `(message, file) => void` for a rejected file or a failed upload.
- `disabled` / `readonly` — no choosing or dropping; `readonly` also hides the remove buttons. Common props: `id`,
  `name`, `aria-label`, `class` (on the root).

## Events

`onChange(value)` whenever the kept files or finished uploads change, and `onError(message, file)` when a file is
rejected by `accept`, `maxSize` or `maxFiles`, or when its upload fails (the row also shows the error).

## Example

```tsx
import { FileUpload, Field } from "march/ui";

// send one file with progress; `signal` lets Cancel abort the request
function sendFile(file: File, ctx: { onProgress: (p: number) => void; signal: AbortSignal }) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");
    xhr.upload.onprogress = (e) => ctx.onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve(JSON.parse(xhr.responseText).url) : reject(new Error(xhr.statusText)));
    xhr.onerror = () => reject(new Error("Network error"));
    ctx.signal.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
}

function Attachments() {
  let $urls: string[] = [];
  return <Field label="Attachments" group>
    <FileUpload bind:value={$urls} multiple maxFiles={5} accept="image/*,.pdf" maxSize={10_000_000}
      upload={sendFile} onError={(msg) => console.warn(msg)} />
  </Field>;
}
```

## Accessibility and keyboard

The drop zone is a focusable `role="button"`: Enter or Space opens the file chooser, and a pasted file is taken like a
dropped one. Rejected files are listed in a `role="alert"` list. Each progress bar is named "Uploading report.pdf",
each button says what it does ("Cancel upload of report.pdf", "Remove report.pdf"), and an upload error is an alert on
its row.

## Common mistakes

- Expecting a URL in the value without `upload`: the value is the `File`; upload it yourself or give `upload`.
- Not passing `signal` to `fetch`: Cancel removes the row, but the request keeps running.
- Relying on `accept` as security: it only filters in the browser; check type and size again on the server.
- Treating every `onError` as a rejected file: a failed upload calls it too, with the error's message and the file; the
  file is already on a row marked as failed.
- Setting `maxFiles` without `multiple`: single mode always keeps one file and ignores it.
