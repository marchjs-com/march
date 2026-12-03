`hasStickyPlayer(key?)` says whether a sticky mini player is open under a key. A sticky `AudioPlayer` docks at the bottom of the page outside your routes and keeps playing while the user navigates; this lets other parts of the app react to it.

## When to use

- Adding bottom padding to the page layout while the dock is open.
- A "Play" button that either starts the dock or does nothing more when it is already open.
- Closing it again: see `closeStickyPlayer()`.

## Parameters

- `key`: the name the player was docked under, default `"audio"`. It is the string you gave to `sticky` (`sticky="radio"`), or `"audio"` for `sticky` set to `true`.

## Returns

`true` while a sticky mini player is docked under that key, else `false`. It is a plain read, not a signal: it does not make an effect re-run when the player opens or closes. Use `onClose` of the player or your own signal to react to changes.

## Example

```tsx
import { AudioPlayer, hasStickyPlayer } from "march/player";

// a sticky mini player docks itself at the bottom and keeps playing across route changes;
// a second one with the same key leaves the playing one in place
export const PlayEpisode = (p: { src: string }) =>
  hasStickyPlayer("radio") ? <span>Already playing</span> : <AudioPlayer src={p.src} variant="mini" sticky="radio" />;
```

## Common mistakes

- Using it inside an effect and expecting updates: it is not reactive.
- Looking for a non-mini player: only `variant="mini"` with `sticky` docks.
