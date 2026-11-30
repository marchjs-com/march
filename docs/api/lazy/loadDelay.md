`loadDelay()` returns the artificial delay, in milliseconds, that `setLoadDelay` has set before every `lazy()` component
and route chunk load. `0` means no delay, which is the normal state. It exists so a demo or test tool can show the
current "slow network" setting, or restore it after changing it.

## When to use

- Showing the current setting in a developer panel, or saving it before a test changes it: **loadDelay**.
- Changing it: **setLoadDelay**.

## How it works

It returns a plain module-level number each time you call it. It is **not a signal**: a UI that must follow changes
should keep its own signal next to the `setLoadDelay` call (or read the value after each change). The value starts at
`0`, is set by `setLoadDelay(ms)` (integer, never negative) and is used by `runLoad` before each load.

## Returns

A number of milliseconds, `0` when off.

## Example

```ts
import { loadDelay, setLoadDelay } from "march/lazy";

// run a check under a simulated slow network and put the old setting back afterwards
export async function withSlowLoads<T>(ms: number, run: () => Promise<T>): Promise<T> {
  const before = loadDelay();
  setLoadDelay(ms);
  try {
    return await run();
  } finally {
    setLoadDelay(before);
  }
}
```

## Common mistakes

- Expecting a reactive value in JSX: it will not update when `setLoadDelay` is called.
- Assuming a non-zero value means the network is slow: it only reports the artificial delay.
