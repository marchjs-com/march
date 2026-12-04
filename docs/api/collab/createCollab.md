`createCollab` makes one replica of a document that several people edit at the same time. Each person (each tab, each
device) has its own replica; replicas send each other small operations through a transport you choose, and every
replica that has received the same operations holds exactly the same document, whatever order they arrived in. It is
the collaboration core every March editor shares: Spreadsheet, BlockNotes and the video editor's review run on it, and
your own whiteboard, form builder or kanban board should too.

## When to use

- Several people (or several tabs of one person) edit one JSON document live: a sheet, a page of notes, a board.
- You want "last writer wins per field" with presence (who is where), short locks and an undo that only takes back
  your own edits.
- Not for character-level merging of one long text field typed by two people at once: that is operational
  transformation, which SourceEditor's collab does for code.

## How it works

The document is plain JSON. A change writes one **path** (`["cells", "B2"]`, `["blocks", "b7", "text"]`) or deletes it;
arrays of `{ id }` objects are addressed by id, never by position. `apply` turns changes into ops stamped with a
Lamport clock and the actor id, merges them here and sends them. For each path the op with the highest stamp wins
(clock first, actor id breaks a tie), and a newer write on a parent path hides older writes below it, so a deleted
block does not come back because of a late edit inside it. When a replica connects it says hello; the others answer
with the ops they hold and their presence, so a late joiner catches up. Order inside a list is data: give items an
`order` key from `orderKey` and read them with `ordered`.

`doc()` and `peers()` are reactive: read them in JSX or an effect and the view follows every change. `subscribe(fn)`
calls you after each merged change with the ops and their origin (`"local"` or `"remote"`).

## Options

- `base` (required): the document everyone starts from; every replica must use the same base.
- `transport`: `{ send, onMessage }`; ready ones are `broadcastTransport(room)`, `memoryRoom().join()` and
  `socketTransport(ws)`. Without one the replica works alone.
- `actor`: this replica's id (default random). `name`, `color`: shared as presence (`color` a theme token such as
  `"brand-blue"`; empty lets views pick `peerColor(actor)`).
- `history`: the UndoStack your own steps go to (an app-wide one, or `false` for none; default its own).
- `presence`: the Presence manager (`presence()` from march/managers/presence) to report peers to the rest of the app.
- `locksFor(path)`: the lock keys guarding a path; an edit under someone else's live lock is refused.
- `lease`, `canSteal`, `presenceTimeout`, `now`, `join` (ask the others for their state, default true), `onChange`.

## Returns

A `Collab`: `doc()`, `get(path)`, `apply(changes, { label, merge, undo })`, `receive(msg)`, `subscribe(fn)`,
`setPresence(state)`, `peers()`, `undo()`, `redo()`, `canUndo()`, `canRedo()`, `history`, `acquire` / `renew` /
`release` / `steal` / `lockOf` for locks, `log()`, `snapshot()`, `compact(upTo)`, `clock()` and `dispose()`.

## Example

```ts
import { createCollab, memoryRoom, broadcastTransport } from "march/collab";

// two editors in one page (a demo, a test)
const room = memoryRoom({ latency: 120 });
const ada = createCollab({ base: { cards: {} }, transport: room.join(), name: "Ada", color: "brand-blue" });
const can = createCollab({ base: { cards: {} }, transport: room.join(), name: "Can" });

ada.apply({ path: ["cards", "c1"], value: { title: "Bütçe", order: "i" } }, { label: "Add card" });
can.apply({ path: ["cards", "c1", "title"], value: "Bütçe 2027" });
can.setPresence({ selection: ["c1"] });
// a moment later both docs are { cards: { c1: { title: "Bütçe 2027", order: "i" } } }
await ada.undo();   // Ada's card goes away for everyone; Can's later title edit is not hers to undo

// tabs of one browser
const shared = createCollab({ base: { cells: {} }, transport: broadcastTransport("sheet-42") });
```

## Common mistakes

- Different `base` documents on different replicas: they then disagree forever. Load the same base, or start empty and
  let one replica seed it.
- Editing array items by index. Paths address arrays of `{ id }` objects by id; give every item an id.
- Calling `compact()` while some peer has not seen the ops yet. Compact only up to a clock every replica has passed
  (a server knows that).
- Putting large blobs in presence: it is sent often and capped at 16 KB.
