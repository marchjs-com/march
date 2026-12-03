`MomentShare` shares "this moment" of a track or a video. A button opens a small panel with the moment in big digits, "Start at 1:23" (on by default), a time field to pick another moment, the link with `#t=1:23` and a Copy button, the system share sheet where the browser has one, and a slot for your QR code.

## When to use

- A "Share this moment" button on a podcast episode, a song, a lecture or a video.
- Links that open at an exact time (also useful for support and review comments).
- To open such a link, call `seekToMoment()` on page load.

## How it works

With a `player`, the moment is the player's time at the moment the panel opens; without one pass `time` (seconds). The link is made by `momentUrl()` from `march/av`: your `url` (default the current page) with `#t=` and the time; an older `#t=` is replaced. The "Start at" switch decides whether the time is in the link at all, and the time field edits the moment (`pick`). `copy` and `native` show or hide the Copy button and the system share sheet. `qr` is a function that returns your QR code for the link, so the library does not carry a QR generator. With `inline`, the panel is drawn in place without a popover; `trigger`, `icon` and `placement` control the button and the popover. `onShare` reports what was done.

## Props

- `player`: The player whose time is shared (march/av); read when the panel opens.
- `time`: The moment in seconds without a player.
- `url`: The page link (default: the current address); an old `#t=` is replaced.
- `title`: Title for the share sheet (default: the player's item title).
- `text`: Text for the share sheet.
- `startAt`: Put the moment in the link (default true); `bind:startAt`.
- `onStartAtChange`: Called when "Start at" changes.
- `pick`: A time field to pick another moment (default true).
- `copy`: The Copy button (default true).
- `native`: The system share sheet button where the browser has one (default true).
- `qr`: Your QR code (or anything) under the link: `(url) => node`.
- `inline`: The panel in place, without a button and popover.
- `trigger`: What opens the panel: your node, or text for the default button.
- `icon`: Icon of the default button (default a link).
- `placement`: Where the panel opens (default bottom-start).
- `format`: Clock text: `(seconds) => "1:23"`.
- `motion`: The digits pop when the moment changes; false (or reduced motion) keeps them still.
- `labels`: Own texts.
- `onShare`: Called with the link after a copy or a share.
- `class`: Extra classes on the root.

## Example

```tsx
import { MomentShare, seekToMoment } from "march/player";

// on the sharing side
export const Share = (p: { player: any }) => <MomentShare player={p.player} />;

// a fixed moment, drawn in place
export const Fixed = () => <MomentShare time={83} url="/ep/4" inline />;

// on the receiving page, once the player exists
export const open = (player: any) => seekToMoment(player); // "#t=1:23" -> seeks to 83 s
```

## Common mistakes

- Forgetting `seekToMoment(player)` on the receiving page: the link then opens, but at the start.
- Sharing a link of a page that requires a login: the person who opens it may not reach the player.
- Passing both `player` and `time`: the player's time wins when the panel opens.
