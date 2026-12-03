`closeStickyPlayer(key?)` closes a sticky mini player and stops its playback. A sticky `AudioPlayer` lives outside the page's routes so it keeps playing across navigation; this is how code outside it (a logout, a "close" link, a route that needs silence) removes it.

## When to use

- Signing out, or leaving a section where the dock does not belong.
- A custom close button not placed inside the player.
- The player's own close button already does the same; you rarely need this for it.

## Parameters

- `key`: the name the player was docked under, default `"audio"` (the value of `sticky`, or `"audio"` for `true`).

## Returns

Nothing. If no player is docked under the key, nothing happens. Otherwise the dock is removed from the page, its media is stopped, the player's resources are released and the player's `onClose` runs once.

## Example

```tsx
import { closeStickyPlayer, hasStickyPlayer } from "march/player";

export function signOut() {
  if (hasStickyPlayer("radio")) closeStickyPlayer("radio");
  // ...clear the session
}
```

## Common mistakes

- Using the wrong key: a player docked with `sticky="radio"` is not closed by `closeStickyPlayer()` (the default `"audio"`).
- Expecting it to pause for later: it closes and stops; a new `AudioPlayer` starts from the beginning.
