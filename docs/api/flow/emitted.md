`emitted(value)` looks at what a node's `run()` returned and says whether it was made with `emit()`. It returns the
`{ port: value }` object the node chose, or `null` when the node just returned an ordinary value.

## When to use

This is the other half of `emit`, used by the flow runner to decide which output edges fire. App code needs it only if
you write your own runner or test node types without running the whole flow:

- a custom executor (a server-side runner that reuses the same node types);
- a unit test: "does the condition node choose `yes` for a big order?".

For ordinary flows use `createFlowRunner` and never call it yourself.

## Parameters and return value

- `value`: anything a `run()` returned (a value, `emit(...)`, `undefined`).
- Returns the ports object when `value` came from `emit`, otherwise `null`. Falsy values and primitives are `null`;
  so is a plain object, even one that looks like `{ yes: 1 }`.

## Example

```ts
import { emit, emitted } from "march/flow";

const result = condition.run!({ input: { total: 900 }, data: { limit: 400 } } as never);

const chosen = emitted(result);
if (chosen) {
  // Only these ports should fire.
  console.log(Object.keys(chosen)); // ["yes"]
} else {
  // A plain value: send it on every output.
}
```

## Common mistakes

- Using `result.yes` directly: the returned object keeps its ports behind a private Symbol key; always go through
  `emitted`.
- Expecting `emitted` to detect `{ yes: 1 }`. Only values wrapped by `emit` count.
