`ListenTogether` is the face of `march/av/sync`: it lets people listen in step. It shows avatars of who is listening, whether you are in step with the host ("In sync", or "+42 ms off" while the playback rate nudges you back), an invite link, a switch for "only the host controls", and a row of reactions that burst up over the bar for everyone in the room.

## When to use

- Listening parties, watch-alongs, shared playlists, study rooms.
- A "friends are listening" bar under a player.
- A single-user player: you do not need it.

## How it works

By default the room is made from the other tabs of the same site (through `BroadcastChannel`), so you can try it without a server. Give `transport` a WebSocket URL to listen across devices. It builds on `listenTogether()` from `march/av/sync`; the component creates the room and disposes it, or you can pass your own `sync` room (then you keep control of it). `onReady` receives the room. The person's own name and avatar come from `name` and `avatar`, and the room is chosen by `room`.

## Props

- `player`: The player kept in step (march/av); without it a silent stand-in (previews).
- `room`: Room name: everyone with the same name listens together.
- `transport`: A march/channel channel, a WebSocket URL or `{ send, listen }` (default: the other tabs of this site).
- `sync`: A room you started with listenTogether() (then room / transport / name are not used).
- `name`: Your name.
- `avatar`: Your picture (URL).
- `host`: Claim the host role when joining.
- `options`: More listenTogether() options (tolerance, hardSeek, nudge, heartbeat, presence, id).
- `max`: Avatars before "+N" (default 5).
- `status`: The sync status chip: true (default), false, or `(status, driftMs) => node`.
- `invite`: The invite button (default true).
- `inviteUrl`: The page the invite link opens (default the current address).
- `hostControls`: The host's "only the host controls" switch (default true).
- `reactions`: The reactions row: emoji (default the quick reactions) or false.
- `burst`: How a reaction bursts: your own `(layer, reaction) => void`, or false for none.
- `announce`: Read others' reactions aloud (polite; default false).
- `motion`: Reactions float up and the status chip pops; false (or reduced motion) keeps them still.
- `labels`: Own texts.
- `onReaction`: Called with every reaction (yours too).
- `onReady`: Gets the room (listenTogether handle).
- `class`: Extra classes on the root.

## Example

```tsx
import { ListenTogether } from "march/player";

export const Party = (p: { player: any }) => (
  <ListenTogether player={p.player} room="friday-mix" name="Ada" />
);

// across devices, through your own WebSocket server
export const Remote = (p: { player: any }) => (
  <ListenTogether player={p.player} room="friday-mix" name="Ada" transport="wss://example.com/sync" />
);
```

## Common mistakes

- Expecting a cross-device room without a `transport`: the default only reaches tabs of the same browser and site.
- Creating several rooms with the same `room` name by accident: they all join the same group.
- Passing a player that is not the one that plays: the sync steers the player you give.
