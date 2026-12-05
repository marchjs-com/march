# DropZone

One place that takes whatever people bring. Files can be dropped on it or picked with Browse; files and screenshots
can be pasted into it (Ctrl / ⌘ + V while it has focus, or anywhere on the page with `paste="page"`); text and links
can be dropped or pasted too, when you give `onText` / `onUrl`. With `page` the whole window becomes the target while
files are dragged over it, and a veil says so. Wrong types and files that are too big are refused with the reason; what
was taken is confirmed in words.

```tsx
import { DropZone } from "march/files";

<DropZone accept="image/*,.pdf" maxSize={10_000_000} onFiles={(files) => upload(files)} />
<DropZone page paste="page" onFiles={attach} onUrl={(url) => addLink(url)} onText={(text) => addNote(text)}
  labels={{ title: "Drop photos, links or notes", hint: "Paste a screenshot with Ctrl + V" }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onFiles` | `(files: File[]) => void` | | files that pass `accept` and `maxSize` |
| `onText` | `(text) => void` | | turns text on (dropped or pasted) |
| `onUrl` | `(url) => void` | | an http(s) address alone; without it links go to `onText` |
| `onReject` | `(files, "type" \| "size") => void` | | refused files and why |
| `accept` | `string` | | like `<input accept>`: `"image/*,.pdf"` |
| `multiple` | `boolean` | `true` | `false`: the first file only |
| `maxSize` | `number` | | largest file in bytes |
| `paste` | `"zone"` · `"page"` · `false` | `"zone"` | where pasting counts (a paste into another field of the page stays that field's) |
| `page` | `boolean` | `false` | the whole window takes files while they are dragged over it |
| `browse` | `boolean` | `true` | the Browse button (a hidden file input) |
| `size` | `"md"` · `"sm"` | `"md"` | a tall area or one row |
| `icon` | icon · `false` | upload arrow | |
| `labels` | `{ title, hint, browse, over, page, taken, text, link, wrongType, tooBig, label }` | translated | every text |
| `disabled` | `boolean` | | |
| `motion` | `boolean \| "none"` | `true` | the icon lifts while files are over it, pops when they land, shakes on a refusal |
| `children` | node | | your own content inside the zone |

## Accessibility

The zone is a named group that takes focus (so a paste can land in it) and Browse is a real button: dropping is never
the only way to add a file. Every outcome ("3 files added", "photo.heic is not a file this place takes", "video.mov is
bigger than 10 MB") is written in a polite live region. The veil is decoration (`aria-hidden`); the zone's own texts
say the same. Motion honours reduced motion.

## Composed of

Button (Browse), Portal (the page veil in the fx layer); the dropzone behavior for files (counted enter / leave,
`accept`), the motion engine for the small animations.
