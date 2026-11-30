`presence()` returns the presence manager's instance: an answer to "is the user here?" as one reactive value. It combines
three signals March already tracks, the page's visibility, the user's recent input and the network connection, into a
single state: `"active"`, `"idle"`, `"away"` or `"offline"`. Chat apps, collaborative editors and dashboards use it to show
a green dot, pause expensive refreshes, or tell a server that this person stepped away.

## When to use

- Showing the user's own status or pausing work when they are away: `presence().state()`.
- Knowing whether the user is present in any open tab of your app: `overall()`.
- Showing other people's status from a socket: `setPeer` / `peers()`.
- Only "no input for a while": the idle manager (`idle()`); only tab visibility: the window manager.

## How it works

`state()` for this tab is computed in this order: no network is `"offline"`; a hidden tab is `"away"`; no input for the
idle manager's timeout is `"idle"`; otherwise `"active"`. `since()` is when it last changed. Starting the presence manager
starts the idle and window managers.

Tabs of the same app talk through the window manager: every tab broadcasts its state, a new tab asks for the others'.
`tabs()` lists the other live tabs, and `overall()` is the most present state among this tab and those tabs
(`active` > `idle` > `away` > `offline`), so a user who is reading in tab B is not reported idle just because tab A is
hidden. Set `shareTabs: false` to opt out.

`peers()` holds other people. The manager does not talk to your server itself: you feed it with
`setPeer(id, state, meta?)` and drop people with `removePeer(id)`. A peer's `since` stays the same while its state does.

To tell your server, pass `report(state, { tab, since })`. It is called when `overall()` changes and then every
`heartbeat` ms (default 30 000; `0` = only on change) as long as `report` is set.

Events: `presence:change` (`{ state, overall }`), `presence:peer` (`{ id, state }`).

## Config

`report` (default `null`), `heartbeat` (30 000), `shareTabs` (true), set with `configurePresence`.

## Example

```tsx
import { presence, configurePresence } from "march/managers";

configurePresence({ report: (state) => socket.send(JSON.stringify({ type: "presence", state })), heartbeat: 30_000 });

// Someone else's state arrives from the server
socket.on("presence", (p) => presence().setPeer(p.userId, p.state, { name: p.name }));

export function Roster() {
  const p = presence();
  return (
    <ul>
      <li>You: {p.overall()}</li>
      <For each={p.peers}>{(peer) => <li>{peer().meta?.name as string}: {peer().state}</li>}</For>
    </ul>
  );
}
```

## Common mistakes

- Using `state()` for "is the user here at all" when they have several tabs: use `overall()`.
- Expecting presence to be sent without `report`: nothing leaves the browser by itself.
- Never calling `removePeer` for people who left: they stay in `peers()`.
