`loadCaptionTrack(src, lang?)` is the old name of `loadCaptions()`: it fetches a caption or lyrics file by URL and returns it as a `CueTrack`. It is the same function (`loadCaptionTrack === loadCaptions`), kept so existing code keeps working.

## When to use

- Existing code that already imports `loadCaptionTrack`.
- For new code, prefer `loadCaptions` from `march/captions`; the behaviour is identical.

## Parameters

- `src`: the URL of a caption or lyrics file. The format is detected from the bytes and the file name, in any format `march/captions` reads (SRT, WebVTT, LRC, ASS, TTML and more), and the character set is detected too.
- `lang`: an optional language code written on the track (`track.lang`) and on cues that do not have their own.

## Returns

A `Promise<CueTrack>`. There is one request per URL for the whole page: the promise is cached, so asking again gives the same track instantly. A failure is forgotten, so a later call tries again. The bytes come through `march/net`, which loads on first use.

## Example

```tsx
import { loadCaptionTrack } from "march/player";

const track = await loadCaptionTrack("/media/song.lrc", "tr");
track.cues.length; // the lines of the song
track.lang; // "tr"

// the same URL again does not fetch twice
const again = await loadCaptionTrack("/media/song.lrc");
```

## Common mistakes

- Editing the returned track in place: it is shared by every caller of the same URL. Edit copies (the editing functions return new tracks).
- Expecting a cache refresh: the cache lives for the page; add a query string to bypass it.
