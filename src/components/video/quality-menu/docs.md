# QualityMenu

The quality picker of a video player. A gear button (light, for over video; a small HD / 4K tag on it says what plays)
opens a menu of the sources, highest first, tagged HD (720p and up) or 4K (2160p and up), and "Auto (720p)" on top,
which names what auto would play on this network right now.

```tsx
<QualityMenu player={player} sources={[
  { src: "/v/2160.mp4", height: 2160, bitrate: 16e6 },
  { src: "/v/1080.mp4", height: 1080, bitrate: 5e6 },
  { src: "/v/480.mp4", height: 480 },
]} />
```

Auto uses `pickQuality(sources, network)`: the highest source whose bitrate (bits per second; estimated from the height
when missing) fits about 80 % of the measured downlink; the lowest on Save-Data or a 2g / slow-2g connection; the
highest when nothing is known. The network comes from the DeviceManager (`navigator.connection`) unless `network` gives
your own accessor. On Auto, a changed network moves to the new pick.

With a `player` (march/av `MediaPlayer`) a choice loads that source as the same item (`player.load({ ...item, src })`)
and puts the time and the play state back once it has loaded. Without one, handle `onChange(value, source)`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `sources` | `{ src, height?, label?, bitrate? }[]` | — | the renditions |
| `value` | index or `"auto"` | `"auto"` | `onChange(value, source)` |
| `auto` | boolean | `true` | the "Auto (720p)" entry |
| `network` | `() => { downlink?, saveData?, effectiveType? }` | DeviceManager | what Auto reads |
| `player` | `MediaPlayer` | — | loads the source, keeps time and play state |
| `tags` | boolean | `true` | HD / 4K tags (menu and button) |
| `inverse` | boolean | `true` | the light button over video |
| `icon` | node | gear + tag | the trigger's own content |
| `labels` | `{ quality, auto(label), hd, uhd }` | `t` texts | |
| `class` | class | — | parts: `m-qm` (trigger), `m-qm-panel`, `m-qm-label`, `m-qm-name`, `m-qm-tag`, `m-qm-badge`, `m-qm-gear` |

`pickQuality(sources, network)` is exported for your own player.

## Accessibility

The trigger is a menu button named "Quality" (`aria-haspopup`, `aria-expanded`); ↓ / ↑ on it opens the menu. Entries
are `menuitemradio`s with the chosen one checked; ↑ ↓ Home End move, Enter picks, Escape closes and returns focus. The
tags are read as part of the entry ("1080p HD").
