`batch(fn)` runs `fn` and holds back every effect until `fn` has finished, so several signal writes cause one update
instead of several. It returns whatever `fn` returns.

## The problem it solves

In March a signal write is not delayed: when you call `$a.set(1)`, every effect that depends on `$a` runs right away,
before the next line of your code. That is what keeps the page in step with your data, but it has a cost when you write
several signals one after the other:

```ts
first.set("Ada");   // an effect that reads first and last runs now, with the old last name
last.set("Lovelace"); // and runs again now
```

The first run saw an inconsistent pair ("Ada" with the old last name), and the work was done twice. `batch` fixes both.

## When to use

- Several writes that belong together (a form reset, loading a record into many fields, applying a server response):
  wrap them in **batch**.
- Event handlers: you do not need it. March already runs every `onClick` / `on:click` handler inside a batch, as well as
  `createRoot` bodies.
- A single write: no batch needed.

## How it works

`batch` raises a counter, runs `fn`, and in a `finally` lowers it. While the counter is above zero a write still stores
its value and marks the dependants stale, but queued effects do not run. When the *outermost* batch ends they run once
each, seeing the final values. Batches nest: an inner `batch` does not flush; only the outermost one does. If `fn`
throws, the counter is still lowered, writes already made stay, and the error propagates after the flush.

Reads inside a batch are always fresh: a `computed` read between two writes recalculates from the current values. Only
*effects* wait.

## Parameters

- `fn` — a function that performs the writes. Its return value is passed through.

## Returns

The value `fn` returned (`T`).

## Example

```tsx
import { signal, batch, effect } from "march";

const first = signal("Grace");
const last = signal("Hopper");
effect(() => console.log(`${first()} ${last()}`)); // Grace Hopper

batch(() => {
  first.set("Ada");
  last.set("Lovelace");
}); // logs once: Ada Lovelace
```

In a component, a handler already batches:

```tsx
export function Profile() {
  let $first = "Grace";
  let $last = "Hopper";
  // one click, two writes, one DOM update: no batch() call needed
  return <button on:click={() => { $first = "Ada"; $last = "Lovelace"; }}>{$first} {$last}</button>;
}
```

## Common mistakes

- Wrapping an `async` function: only the code before the first `await` is inside the batch. Writes after it are
  separate. Batch each synchronous group.
- Expecting effects to have run on the line after a write inside the batch: they run when the batch ends. Read the signal
  or a computed if you need the new value now.
- Adding `batch` around a single write or inside a handler "to be safe": it is harmless but does nothing extra.
