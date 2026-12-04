# CastButton

The cast / AirPlay button of a player. It is drawn only where the browser can send the video to another screen:

- the **Remote Playback API** (`video.remote`): it watches for screens with `watchAvailability`, a press opens the
  browser's picker (`remote.prompt()`), and the `connecting` / `connect` / `disconnect` events drive its state;
- Safari's **AirPlay** (`WebKitPlaybackTargetAvailabilityEvent`): a press opens `webkitShowPlaybackTargetPicker()`.

Elsewhere it renders nothing. While connected it is pressed (accent glyph with a glow); while connecting it dims.

```tsx
<CastButton player={player} />
<CastButton video={() => $video} hideWhenUnavailable={false} onState={(s) => console.log(s)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | `MediaPlayer` | — | its `element()` is cast |
| `video` | accessor | — | the media element without a player |
| `label` | string | `t\`Cast\`` | accessible name and tooltip |
| `icon` | icon | cast glyph (AirPlay glyph on Safari) | |
| `hideWhenUnavailable` | boolean | `true` | `false`: a disabled button while no screen is found |
| `onState` | `(state) => void` | — | "connecting", "connected", "disconnected" |
| `class` | class | — | parts: `m-cast-icon`; state classes `m-cast-connected`, `m-cast-connecting`, `m-cast-disconnected` |

## Accessibility

An IconButton named "Cast" with `aria-pressed` true while connected, so screen readers say "Cast, toggle button,
pressed". With `hideWhenUnavailable={false}` it stays in place disabled instead of appearing and vanishing. Where a
device cannot watch for screens in the background (`NotSupportedError`), the button is shown and the browser's picker
tells whether a screen is there.
