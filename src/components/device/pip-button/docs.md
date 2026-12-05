# PipButton

Picture in picture for a video: it keeps playing in a small floating window while people read the rest of the page,
switch tabs or use another app. The button follows the real state (the floating window's own close button, another
video taking over), uses Safari's presentation mode where only that exists, and is disabled (or hidden) where the
browser has no picture in picture, the page's Permissions-Policy does not allow it, or the video says
`disablePictureInPicture`.

```tsx
import { PipButton } from "march/device";

let video: HTMLVideoElement | undefined;
<video bind:this={video} src="talk.mp4" controls />
<PipButton video={() => video} onChange={(inside) => inside && toast("Keeps playing while you browse")} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `video` | `HTMLVideoElement` · `() => element` | | the video |
| `labels` | `{ enter, exit, unsupported }` | translated | the button's name in each state |
| `icon` | icon | picture-in-picture glyph | |
| `unsupported` | `"disable"` · `"hide"` | `"disable"` | |
| `onChange` | `(inside) => void` | | entered or left picture in picture |
| `variant` | IconButton look | `"ghost"` | |
| `class` | | | |

`canPip(video)`, `inPip(video)` and `togglePip(video)` are the same logic without the button.

## Accessibility

An IconButton named for what it does now ("Picture in picture" / "Back to the page"), with `aria-pressed` while the
video floats. Where it cannot work its name says so and it is disabled.

## Composed of

IconButton.
