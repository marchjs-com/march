`connectLive(feed, push, onError?)` connects a source of live captions and calls `push` with every message. It hides the three usual ways to receive them: a WebSocket, a server-sent event stream, or something you already have (an async iterable or a callback). It returns a function that stops listening.

## When to use

- Live captions for a stream or a meeting, with `rollLines()` folding the messages.
- You use the same code for a socket, an event stream and a test stream.
- `CaptionOverlay` already does this for its `live` prop; call it yourself for a custom surface.

## Parameters

- `feed`: a string URL (`ws:` or `wss:` is a WebSocket; `sse:/path` or an `http(s)` URL is an event stream), an async iterable of `LiveCue | string`, or a function `(push) => void | stop` that you drive yourself.
- `push`: called with each message as a `LiveCue | string`. Text messages are parsed as JSON when they are JSON.
- `onError`: called when connecting or reading fails.

## Returns

A stop function. Call it when the view goes away; after that nothing more is pushed. The network part (`march/net`) loads only when a URL is given, so a callback or iterable feed adds no network code.

## Example

```tsx
import { type LiveLine } from "march/ui";
import { connectLive, rollLines } from "march/player";

let lines: LiveLine[] = [];

const stop = connectLive(
  "wss://example.com/captions",
  (m) => { lines = rollLines(lines, m, 2); render(lines); },
  (e) => console.warn("live captions failed", e),
);

// when the view goes away
stop();
```

## Common mistakes

- Never calling the stop function: the socket stays open after the component is gone.
- Expecting reconnection: it connects once; a dropped connection reports through `onError`.
