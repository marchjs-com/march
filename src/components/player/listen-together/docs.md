# ListenTogether

Listen in step with other people: the face of `march/av/sync`. Avatars of who is listening, whether you are in step
with the host ("In sync", or "+42 ms off" while the rate nudges you back), an invite link, the host's "only the host
controls" switch, and a row of reactions that burst up over the bar for everyone in the room. Out of the box the room
is the other tabs of the same site (BroadcastChannel); give `transport` a WebSocket URL to listen across devices.

```tsx
import { ListenTogether } from "march/player";
<ListenTogether player={player} room="friday-mix" name="Ada" />
<ListenTogether player={player} room={roomFromUrl() ?? "lobby"} transport="wss://example.test/live" reactions={["🔥", "💃", "😂"]} />
<ListenTogether player={player} sync={listenTogether(player, { room: "class-4", host: true, hostOnly: true })} hostControls={false} />
```

## Props

| Prop | |
|---|---|
| `player` | The MediaPlayer kept in step (march/av); without it a silent stand-in (previews). |
| `room` | Room name (default "listen"); everyone with the same name listens together. |
| `transport` | A march/channel channel, a WebSocket URL (march/net), or `{ send, listen }`; default the site's other tabs. |
| `sync` | A room you started with `listenTogether()` yourself (then `room`, `transport`, `name`… are not used and you dispose it). |
| `name` / `avatar` / `host` | You as the others see you; claim the host role when joining. |
| `options` | Other `listenTogether()` options: `tolerance`, `hardSeek`, `nudge`, `heartbeat`, `presence`, `id`, `hostOnly`. |
| `max` | Avatars before "+N" (default 5). |
| `status` | The sync chip: `true` (default), `false`, or `(status, driftMs) => node`. |
| `invite` / `inviteUrl` | The Invite button (a MomentShare with the `?listen=room` link; default `true`) and the page it opens. |
| `hostControls` | The "only the host controls" switch (default `true`; only the host can turn it). |
| `reactions` | The emoji row (default ReactionPicker's quick reactions) or `false`. |
| `burst` | Your own `(layer, reaction) => void` instead of the floating emoji, or `false`. |
| `announce` | Read the others' reactions in a polite status (default `false`). |
| `motion` | Reactions float up; `false` (or reduced motion) shows them briefly in place. |
| `labels` | `{ listening ("{0} listening"), alone, host, syncing, inSync, drift ("{0} ms off"), hostOnly, invite, inviteTitle, join, you, reactions, reacted }`. |
| `onReaction` / `onReady` | Every reaction `{ emoji, from, name, me }`; the room handle. |
| `class` | Extra classes; other attributes go to the root. |

When the browser refuses to start playing without a tap (autoplay rules), a "Tap to join" button appears.

## Accessibility

- The root is a `group` named "3 listening"; the avatars are an AvatarGroup with the same name.
- The status is a Badge with a dot and text (never color alone).
- Reactions are a ReactionPicker toolbar (arrow keys); the bursts are decoration (`aria-hidden`); with `announce`
  the others' reactions are read politely.
- "Only the host controls" is a `switch`, disabled for everyone but the host.

## Composed of

AvatarGroup (listeners), ReactionPicker (reactions), MomentShare (invite), Badge (sync status), Toggle (host only),
Button (tap to join).
