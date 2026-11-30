`mediaKind(src)` guesses what a media URL points to, from its file extension alone: `"video"`, `"audio"` or
`"image"`. It downloads nothing and does not look at the server's content type, so it is instant and safe to call
while rendering. `Media` uses it for `kind="auto"`, `openMedia` uses it by default, and `Overlay` uses it to decide
between an image and a video layer. Use it yourself to pick an icon for an attachment, to choose a player, or to
filter a list of files.

## Parameters

- `src` — the URL or file name (any value; it is turned into a string, `null` / `undefined` become `""`). A query
  string or hash after the extension is fine: `clip.mp4?v=2` and `song.mp3#t=30` are recognised.

## Returns

- `"video"` for `.mp4`, `.m4v`, `.mov`, `.webm`, `.ogv`.
- `"audio"` for `.mp3`, `.m4a`, `.aac`, `.wav`, `.ogg`, `.oga`, `.opus`, `.flac`.
- `"image"` for everything else, including no extension at all.

The match ignores case (`PHOTO.MP4` is a video).

## Example

```tsx
import { mediaKind } from "march/ui";
import { Icon, image, video, music } from "march/icons";
import { For } from "march";

const icons = { image, video, audio: music };

// one row per attachment with an icon for its kind
const Files = (props: { files: { name: string; url: string }[] }) =>
  <ul>
    <For each={props.files} key="url">{(f) =>
      <li><Icon of={icons[mediaKind(f().url)]} /> {f().name}</li>}
    </For>
  </ul>;
```

## Common mistakes

- Treating `"image"` as "this is an image": it also means "unknown". A PDF or a URL without an extension
  (`/files/42`) returns `"image"` too. When you have the real MIME type (an upload's `file.type`), prefer it.
- Expecting `.ogg` to be video: Ogg files are classified as audio; use `.ogv` for Ogg video.
