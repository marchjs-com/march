`create()` builds the undo stack engine itself: the list of past and future steps, the merge window, transactions and
the saved point. It is an internal building block: the app-wide `UndoManager` calls it with its own config and a
`pub` function that forwards events to the managers channel.

## When to use

In application code you do not call it. Use **`undoHistory()`** (`march/managers/undo`) for a history that belongs to
one component, or the **UndoManager** for the app-wide one. `create` is exported so that a manager wrapper can pass a
full `UndoConfig` and its own event publisher.

## How it works

`create(cfg, pub?)` returns an `UndoStack` (see `undoHistory` for what every method does). The difference from
`undoHistory` is that nothing is defaulted: you must pass the whole `UndoConfig`, `{ limit, mergeMs, commands }`.
`undoHistory` is simply `create({ limit: 100, mergeMs: 1000, commands: false, ...config })` with no event publisher.

The `pub(type, detail?)` callback is called after each change with one of `"push"`, `"undo"`, `"redo"`, `"saved"`,
`"clear"`; `push`, `undo` and `redo` carry `{ label }`. The default publisher does nothing. The `commands` flag is not
read by the engine itself; the manager wrapper uses it to decide whether to record commands whose `run()` returns
`{ undo }`.

## Parameters

- `cfg` — `UndoConfig`: `limit` (steps kept), `mergeMs` (merge window), `commands` (record commands).
- `pub` — optional event callback, default a no-op.

## Returns

An `UndoStack`. Its `past` / `future` accessors, `canUndo()` and `atSaved()` are reactive.

## Example

```ts
import { create } from "march/managers/undo/history";

// Wire the engine to your own event sink (the UndoManager does this with its channel)
const events: string[] = [];
const stack = create({ limit: 50, mergeMs: 500, commands: false }, (type) => events.push(type));

let value = 0;
stack.run("Increment", () => ++value, () => --value);
await stack.undo();
console.log(value, events); // 0, ["push", "undo"]
```

## Common mistakes

- Passing a partial config: unlike `undoHistory`, `create` has no defaults, so a missing `limit` or `mergeMs` becomes
  `undefined` and breaks trimming and merging.
- Using `create` for a component history: prefer `undoHistory`, which has the defaults and the right `commands` flag.
