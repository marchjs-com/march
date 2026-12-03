# MomentShare

Share "this moment" of a track or a video. A button opens a small panel: the moment in big digits, "Start at 1:23"
(on by default), a time field to pick another moment, the link with `#t=1:23` (`momentUrl` from march/av) and a Copy
button, the system share sheet where the browser has one, and a slot for your QR code. With a `player` the moment is
the player's time when the panel opens. `seekToMoment(player)` is the other half: it opens a shared link at its moment.

```tsx
import { MomentShare, seekToMoment } from "march/social";
<MomentShare player={player} />
<MomentShare time={83} url="https://example.test/ep/4" inline pick={false} qr={(url) => <MyQr value={url} />} />
seekToMoment(player)            // on page load: "#t=1:23" → player.seek(83) once the length is known; returns 83 or null
```

## Props

| Prop | |
|---|---|
| `player` | A MediaPlayer (march/av): its time when the panel opens; the item's title goes to the share sheet. |
| `time` | The moment in seconds without a player (inline: followed until the field is edited). |
| `url` | The page link (default the current address); an old `#t=` is replaced. |
| `title` / `text` | Title and text for the system share sheet. |
| `startAt` / `bind:startAt` / `onStartAtChange` | Put the moment in the link (default `true`); off: the plain link. |
| `pick` | The time field ("1:23", "83", "1m23s"; default `true`). |
| `copy` | The Copy button (default `true`). |
| `native` | The "Share…" button (`navigator.share`, shown only where it exists; default `true`). |
| `qr` | `(url) => node` under the link: your QR code, kept current. |
| `inline` | The panel in place, without the button and popover. |
| `trigger` / `icon` | Your own trigger node, or the default button's text; the default button's icon (a link). |
| `placement` | Where the panel opens (default `bottom-start`). |
| `format` | Clock text of the big digits and the switch `(seconds) => string` (default "1:23" / "1:02:03"); the field and the link keep "1:23". |
| `motion` | The digits pop when the moment changes; `false` (or reduced motion) keeps them still. |
| `labels` | `{ trigger, title, startAt ("Start at {0}"), time, link, copy, copied, share, invalid }`. |
| `onShare` | `(url, how, sec)` after a copy (`"copy"`) or a share (`"native"`); `sec` is null with Start at off. |
| `class` | Extra classes; other attributes go to the root. |

`seekToMoment(player, where = location)`: reads `#t=1:23`, `?t=83` or `#t=1m23s` from `where` (a URL or
`{ href }`), seeks now when the length is known, else on `loadedmetadata`. Returns the seconds or `null`.

## Accessibility

- The trigger is a Button that opens a Popover dialog titled "Share this moment"; focus goes into the panel and back.
- The big digits are decoration; the moment is spoken by the switch's label ("Start at 1:23"), a real `switch`.
- The time field and the link field are labelled ("Time", "Link"); a wrong time shows an error under the field.
- Copy announces "Copied" (polite); the share sheet is the system's own.

## Composed of

Button (trigger, Share…), CopyButton (copy the link), Popover (the panel), Toggle (Start at), TextInput (time, link).
