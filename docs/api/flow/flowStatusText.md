`flowStatusText(status)` turns a node's run state, such as `"running"` or `"error"`, into the short word shown to people in
the current language: `idle`, `queued`, `running`, `done`, `failed`, `skipped`. It is the text the canvas reads out for a
node and FlowControls shows, so your own run list can say the same words.

## When to use

- A custom run log or inspector next to the canvas that lists nodes with their states.
- A tooltip or a screen-reader label for a node you draw yourself.

For the status of the whole run (Ready, Running, Paused, Finished) use FlowControls, which has its own labels.

## Parameters and return value

- `status`: a string, normally a `NodeStatus`: `"idle" | "queued" | "running" | "done" | "error" | "skipped"`.
- Returns the translated word. Mapping: `queued` to "queued", `running` to "running", `done` to "done", `error` to
  "failed", `skipped` to "skipped", `idle` to "idle". Anything else comes back unchanged (untranslated).

The words go through `t`, so they follow the app's language.

## Example

```ts
import { flowStatusText } from "march/flow";

// A plain list of what every node did in the last run.
<ul>
  <For each={flow.nodes} key="id">
    {(node) => (
      <li>{node().id}: {() => flowStatusText(flow.status().get(node().id) ?? "idle")}</li>
    )}
  </For>
</ul>
```

## Common mistakes

- Expecting `flow.status()` to hold `"idle"`: a node without a state has no entry there, so the `?? "idle"` in the
  example is yours; `flowStatusText("idle")` then gives the translated word.
- Comparing the result with a string. It is for display; compare the `NodeStatus` itself.
