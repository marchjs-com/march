`LEVELS` is the list of log levels in order from the most to the least verbose: `["debug", "info", "warn", "error"]`. The
log manager compares levels by their position in this list: a message is written only when its level comes at or after the
configured minimum.

## When to use

- Building a level picker for a log panel or a settings page.
- Comparing two levels yourself, for example in a custom transport that only wants `warn` and above.
- To log, you do not need it: call `logger().info(...)`; to set the minimum, `configureLog({ level: "warn" })` or
  `logger().setLevel("warn")`.

## How it works

It is a readonly array typed `readonly Level[]`, where `Level` is `"debug" | "info" | "warn" | "error"`. The index is the
rank: `debug` is 0 and `error` is 3. The manager's check is "rank of the message level is not lower than the rank of the
current level", so with the level `"warn"` only `warn` and `error` get through. The default level is `"info"`.

## Example

```tsx
import { LEVELS, logger, type Level, type Transport } from "march/managers";

// a select that changes the minimum level at run time
export function LevelPicker() {
  return (
    <select on:change={(e) => logger().setLevel((e.target as HTMLSelectElement).value as Level)}>
      <For each={LEVELS}>{(l) => <option value={l()}>{l()}</option>}</For>
    </select>
  );
}

// a transport that keeps only warnings and errors
const rank = (l: Level) => LEVELS.indexOf(l);
export const alerts: Transport = {
  name: "alerts",
  write: (e) => { if (rank(e.level) >= rank("warn")) sendToPager(e); },
};
```

## Common mistakes

- Reordering or mutating it: the manager relies on this order. Treat it as constant.
- Comparing level names as strings (`"warn" > "error"` is alphabetical); compare their index in `LEVELS`.
