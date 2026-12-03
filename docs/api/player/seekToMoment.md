`seekToMoment(player, where?)` is the receiving side of `MomentShare`: it reads the moment from the address (`#t=1:23`, `?t=83`, `#t=1m23s`) and seeks the player there once its length is known. Call it once on page load.

## When to use

- Opening a shared link at the exact moment: an episode, a song or a video.
- Any page that shows a player and should honour `#t=`.
- To create the link, use `MomentShare` or `momentUrl()` from `march/av`.

## Parameters

- `player`: a `MediaPlayer` from `march/av`.
- `where`: the address to read: a string, an object with `href` (a `Location`), or `null`. Default: the current page's location.

## Returns

The moment in seconds, or `null` when the address has none. If the player already knows its duration it seeks at once; otherwise it waits for its `loadedmetadata` event, seeks once, and removes the listener. It does not start playback: browsers do not allow that without a gesture.

## Example

```tsx
import { mediaPlayer } from "march/av";
import { seekToMoment } from "march/player";

const player = mediaPlayer("/media/episode-4.mp3");

// "https://site.com/ep/4#t=1:23" opens at 83 s
const at = seekToMoment(player);
at; // 83, or null when the address has no moment

seekToMoment(player, "/ep/4?t=125"); // 125
```

## Common mistakes

- Calling it before the player exists: create the player first.
- Expecting autoplay: only the position is set; the user still presses play.
