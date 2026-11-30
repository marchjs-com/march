`appWindow()` is the app's view of "this browser tab, and all the other tabs of the same app". It tells you whether the tab
is visible and focused, how many tabs of your app are open, and which one is the **leader**; and it lets tabs send each
other messages. The classic use is shared work: if three tabs are open, only the leader should poll the server or hold
the websocket, and when the leader closes, the next oldest tab takes over by itself.

## When to use

- Pause polling, video or animation when the tab is hidden: `visible()`.
- Run something once across all tabs (a poller, a socket, a sync job): do it only when `leader()` is true.
- Tell other tabs about a change: sign-out, a cart update, "theme changed": `broadcast` and `on`.
- Show "this app is open in 2 other tabs": `count()`.
- Same-tab communication between components: use a signal or the `channels`; this is for tabs.

## How it works

Each tab gets a random `id` and a start time. Tabs talk over one `BroadcastChannel` (name `channel`, default
`"march:window"`): a new tab says hello, every tab sends a "still here" ping each `heartbeat` ms (default 2000), and a
tab sends goodbye when the page is hidden for good (`pagehide`). A tab silent for more than `ttl` ms (default 6000,
three beats) is forgotten, so crashed or frozen tabs drop out. The **leader is the oldest tab** (ties broken by id).

Members, all reactive unless noted:

- `id`: this tab's id (constant).
- `visible()` / `focused()`: from `visibilitychange`, `focus` and `blur`.
- `tabs()`: every open tab, this one included, oldest first: `{ id, since, visible, focused, self }`.
- `count()`: the number of tabs; `leader()`: this tab is first.
- `broadcast(type, data?)`: send to the **other** tabs (not to this one). `data` must be structured-cloneable.
- `on(type, fn)`: `fn(data, fromTabId)` for messages of that type; returns `off`. Inside a component the listener is
  removed with it.

Events on the managers channel: `window:visible`, `window:hidden`, `window:focus`, `window:blur`, `window:tabs`
(`{ count }`), `window:leader` (`{ leader }`), `window:message` (`{ type, from }`). Without `BroadcastChannel` (old
browsers) the tab is simply alone and always the leader.

## Example

```tsx
import { effect, onCleanup } from "march";
import { appWindow } from "march/managers";

const w = appWindow();

// Only the leader tab polls; when it closes, the next oldest takes over
effect(() => {
  if (!w.leader()) return;
  const timer = setInterval(() => refreshNotifications(), 15000);
  onCleanup(() => clearInterval(timer));   // runs before each re-run and on stop
});

// All tabs: react when another tab signs out
w.on("signed-out", () => location.assign("/login"));
export const signOut = () => { w.broadcast("signed-out"); location.assign("/login"); };

export function TabBadge() {
  return <small>{() => (w.count() > 1 ? `Open in ${w.count()} tabs` : "")}{() => (w.visible() ? "" : " (hidden)")}</small>;
}
```

## Common mistakes

- Expecting `broadcast` to reach the sender too: it goes only to other tabs. Run the local action yourself.
- Using `leader()` once, outside an effect: it can change when tabs open and close. Read it inside an `effect`.
- Sending functions or DOM nodes: only structured-cloneable data survives.
- Tabs in different origins or browsers do not see each other (BroadcastChannel is per origin and browser profile).
