`resetChannelTabs()` closes the app's connection to other browser tabs and forgets it. It exists for tests: channels
with `crossTab: true` talk to other tabs through one `BroadcastChannel` that March opens on first use. A test that
installs a fake `BroadcastChannel` needs March to open a new connection with it. This call makes that happen. It is not
used in app code.

## When to use

- A unit test of a `crossTab` channel that replaces `globalThis.BroadcastChannel` with a mock: call
  **resetChannelTabs()** after installing (or restoring) the mock, so the next use picks it up.
- Never in production code: closing the connection stops the tab from receiving messages until the next use reopens it.

## How it works

March keeps one cached `BroadcastChannel` named `march:channels`. `resetChannelTabs()` calls `close()` on it and clears
the cache. The connection is opened again lazily, the next time a `crossTab` channel is declared or emits, using
whatever `globalThis.BroadcastChannel` is at that moment. Channel listeners, sticky values and history are not touched.
Where there is no `BroadcastChannel` (older environments, some test runners), `crossTab` channels simply behave like
local ones.

## Example

```ts
import { channel, resetChannelTabs } from "march/channel";

class FakeBroadcast {
  static last: FakeBroadcast | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  posted: unknown[] = [];
  constructor(public name: string) { FakeBroadcast.last = this; }
  postMessage(data: unknown) { this.posted.push(data); }
  close() {}
}

(globalThis as any).BroadcastChannel = FakeBroadcast;
resetChannelTabs();                                    // forget the real one: the next use opens the fake

const theme = channel<string>("theme", { crossTab: true, sticky: true });
theme.emit("dark");
console.log(FakeBroadcast.last?.posted);               // the message that would go to other tabs
```

## Common mistakes

- Calling it before installing the mock: the next use would still have been the old object; call it after.
- Calling it in app code to "refresh" cross-tab: it does not resend anything.
