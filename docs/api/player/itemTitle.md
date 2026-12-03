`itemTitle(item)` returns the title a playlist row shows for a media item: its `title`, or, when it has none, the file name taken from its `src`.

## When to use

- Your own list, notification or "now playing" label that must match what `Playlist` shows.
- A fallback so an untitled upload still has a readable name.
- Not for a full "artist - title" line: it gives the title only.

## Parameters

- `item`: a `MediaItem` (`{ src, title?, artist?, ... }`).

## Returns

A string. If `item.title` is non-empty it is returned as is. Otherwise the last path segment of `item.src` is used, without the query or the `#` part, URL-decoded (`"/media/Yaz%20Gecesi.mp3?x=1"` gives `"Yaz Gecesi.mp3"`). If nothing can be taken from the address, the address itself is returned.

## Example

```tsx
import { itemTitle } from "march/player";

itemTitle({ src: "/media/a.mp3", title: "Yaz Gecesi" }); // "Yaz Gecesi"
itemTitle({ src: "/media/Yaz%20Gecesi.mp3?x=1" }); // "Yaz Gecesi.mp3"

export const Queue = (p: { items: { src: string; title?: string }[] }) => (
  <ol>{p.items.map((it) => <li>{itemTitle(it)}</li>)}</ol>
);
```

## Common mistakes

- Expecting the extension to be removed: the file name keeps `.mp3`.
- Passing an item without `src` or `title`: you get an empty or odd string; give each item a `src`.
