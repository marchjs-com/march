`disposePresence()` shuts the presence manager down. The presence manager combines idle time, tab visibility and the
connection into one state (active, idle, away, offline), shares it with the user's other tabs and reports it to your
server. `disposePresence()` stops all of that and forgets the instance. It returns nothing.

## When to use

- Signing out: stop telling the server this user is active.
- Test clean-up.
- Changing `report`, `heartbeat` or `shareTabs`: **configurePresence** disposes for you.

## How it works

It stops the two reactive effects (the one that broadcasts this tab's state and the one that calls `report` and emits
`presence:change`), unregisters the two tab-to-tab message handlers, clears the heartbeat interval and removes the
window `online` and `offline` listeners. No "offline" message is sent to the server, and the other tabs keep the
last state they received from this one until they notice it is gone. The tab list and the `peers()` from the server live
in the instance and are lost, so call `setPeer(...)` again. Idle and Window are separate managers and are not disposed.

## Example

```ts
import { presence, configurePresence, disposePresence } from "march/managers";

configurePresence({ report: (state) => socket.send({ type: "presence", state }), heartbeat: 30_000 });
console.log(presence().state());      // "active"

async function signOut() {
  socket.send({ type: "presence", state: "offline" });   // tell the server yourself
  disposePresence();                                     // stop heartbeats and tab messages
}
```

## Common mistakes

- Expecting dispose to report "offline": it sends nothing; send it yourself before.
- Forgetting that `peers()` is empty after the next `presence()`: re-feed it from your socket.
