`LiveCursors` draws other people's cursors over any area: an arrow (or a text caret) in each person's colour with their
name, their selections, a ripple when they click and an optional chat bubble at the cursor. Positions usually arrive
10–20 times a second from the network; LiveCursors glides every cursor to its latest position on one spring, so the
movement looks smooth even when the updates are not.

## When to use

- A whiteboard, a design canvas, a shared map or a document where several people work at once.
- Showing who is here as avatars: **PresenceStack** (use both together).
- Your own pointer: it is never drawn; `onLocalMove` / `trackCursor()` give you its position to send.

## How it works

Put `LiveCursors` inside a positioned container; it fills it as a layer that takes no clicks and is hidden from screen
readers. Give it `cursors` (`{ id, name?, x, y, … }[]`, read live) or push positions through the `api`
(`peerCursor(id, pos)`), whichever suits your channel. With `units="ratio"` (default) x and y are fractions of the
container, so people with different screen sizes point at the same spot; with `"px"` you convert them (pan and zoom).

Cursor nodes are kept by id; only their `transform` changes, on the shared animation clock, so many cursors stay cheap.
A cursor that has not moved for `idleAfter` ms fades; `hidden` hides it until its next move. A cursor near the end edge
flips its tag inward. `selection` rectangles, `chat` text and an increasing `clicks` counter (a ripple) can come with
any update.

## Props

- `cursors`, `units`, `smooth`, `spring`, `idleAfter`, `shape`, `caretHeight`, `blink`.
- Parts: `tags`, `pointer`, `selections`, `ripples`, `chat`; colours: `palette`, `colorOf`.
- Your pointer: `onLocalMove`, `onLocalClick`, `throttle`, `area`.
- `announce`, `labels`, `motion`, `enter`, `leave`, `ripple`, `api`.

## Example

```tsx
import { LiveCursors } from "march/ui";

function Board(props: { room: Room }) {
  let $cursors: RemoteCursor[] = [];
  props.room.on("cursors", (list) => { $cursors = list; });
  return <div style={{ position: "relative" }} class="board">
    <Canvas />
    <LiveCursors cursors={$cursors} onLocalMove={(p) => props.room.send({ cursor: p })} />
  </div>;
}
```

## Common mistakes

- A container without `position: relative`: the layer then covers a distant ancestor.
- Sending positions in px between people with different window sizes: use the default ratio units.
- Sending every pointer event: let `throttle` (50 ms) do its job; the spring fills the gaps.
