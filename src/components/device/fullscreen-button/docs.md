# FullscreenButton

One button for full screen and back, for any element (a video player, a map, a slide deck, a game board, a photo) or
the whole page. It follows the real state, so Escape, F11 or the system's own controls turn it back; it uses the
prefixed API where only that exists (older Safari) and the video's own full screen on iPhone, where elements cannot
go full screen. Where full screen is not available at all (an iframe without `allowfullscreen`, a browser without the
API) it is disabled with a reason in its name, or hidden.

```tsx
import { FullscreenButton, toggleFullscreen } from "march/device";

<div id="board">…<FullscreenButton target="#board" /></div>
<FullscreenButton />                                     // the whole page
<FullscreenButton target={() => player.el} unsupported="hide" onChange={(full) => full && lockLandscape()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `target` | element · selector · `() => element` | the page | what goes full screen |
| `labels` | `{ enter, exit, unsupported }` | translated | the button's name in each state |
| `icon` / `exitIcon` | icon | maximize / minimize | |
| `unsupported` | `"disable"` · `"hide"` | `"disable"` | where full screen is not available |
| `onChange` | `(full) => void` | | the target entered or left full screen |
| `variant` | IconButton look | `"ghost"` | |
| `class` | | | |

`canFullscreen(el)`, `toggleFullscreen(el)` and `fullscreenElement()` are the same logic without the button.

## Accessibility

An IconButton named for what it does now ("Full screen" / "Exit full screen"), with `aria-pressed` while its target is
full screen. Escape always leaves full screen (the browser's rule). Where it cannot work its name says so and it is
disabled, not silently broken.

## Composed of

IconButton.
