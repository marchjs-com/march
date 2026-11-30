`dropzone(el, options)` makes an element accept **files dragged onto it** from the desktop (and, when asked, files
pasted into it). It takes care of the fiddly parts: the "files are over me" highlight that does not flicker when the
pointer crosses child elements, ignoring dragged text and links, filtering by type like `<input accept>`, and telling
you which files were refused. It never replaces the normal "Choose file" button: keyboard and click stay with your
component.

## When to use

- An upload area, an avatar drop target, a "drop images here" editor: **dropzone()**.
- Picking files with a dialog: a file input (with the same `accept` text).
- Dragging items *inside* your app (cards, rows): `draggable()`.

## How it works

`dropzone` adds `dragenter`, `dragover`, `dragleave`, `drop` (and `paste` when enabled) listeners to `el` and returns the
cleanup.

- Only drags that carry **files** count; a dragged link or selection is left alone and the browser's default stays.
- Entering and leaving child elements fires many events; they are counted, so `onOver(true)` is called once when files
  first come over the zone and `onOver(false)` once when they leave or are dropped. The class `is-drop-over` is toggled
  on the element at the same moments, so you can style it in CSS without any code.
- The drop's default (the browser opening the file) is prevented, the cursor shows "copy".
- `accept` uses the syntax of `<input accept>`, comma separated: `image/*`, `.pdf`, `text/csv`. Matching is
  case-insensitive; extensions compare with the file name's end, `type/*` with the MIME prefix, other entries exactly.
  An empty or missing `accept` takes all. Files that match go to `onFiles(files)`, the others to `onReject(files)`.
- `single: true` passes only the first accepted file.
- `paste: true` also takes files from the clipboard while focus is inside the zone (a screenshot pasted into an editor).
  The zone usually needs `tabindex="0"` to receive paste events.
- `disabled()` — return true to pause everything (no highlight, no files, drops are ignored).

Types of `File` objects come from the operating system, so a file with an unknown type may only match by extension.

## Example

```tsx
import { dropzone } from "march/behaviors/dropzone";

function ImageDrop(props: { upload: (f: File) => Promise<void> }) {
  let $over = false;
  let $error = "";
  return <div
    tabindex="0"
    class={["drop", { highlighted: $over }]}
    use:dropzone={[dropzone, {
      accept: "image/*,.svg",
      paste: true,                                       // Ctrl+V a screenshot here
      onOver: (on) => { $over = on; },
      onFiles: (files) => { $error = ""; files.forEach((f) => void props.upload(f)); },
      onReject: (files) => { $error = `${files.length} file(s) are not images`; },
    }]}
  >
    Drop images here, or paste them
    <If when={$error}><p role="alert">{$error}</p></If>
  </div>;
}
```

## Common mistakes

- Offering drag and drop as the only way to add a file: keep a button or an input for keyboard and touch users.
- Expecting `onFiles` for rejected files: they go to `onReject`; with `accept: ".png"` a `.PNG` file still matches.
- Reading file contents inside `onOver`: during a drag the browser does not expose them; wait for `onFiles`.
