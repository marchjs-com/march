`createFlowRunner(flow, options?)` makes the **executor** of a flow: it walks the nodes in order, calls each node type's
`run()`, and writes what happens (which node is running, which failed, which values travelled along which edge) back into
the flow store, so `FlowCanvas` can glow, shake and animate it. It also keeps a timeline of the run and a clock. It is
the engine behind `FlowControls` and `FlowTimeline`.

## When to use

- You want a flow to run inside the page: demos, workflow simulators, a "test run" button next to the editor.
- You need to run, pause, step and reset from your own buttons instead of `FlowControls`: the runner is plain data and
  methods, so any UI can drive it.
- Not for real server-side automation by itself: the `run()` functions execute in the page, on the motion clock. For a
  server, reuse the same node types with your own executor (see `emitted`).

## Parameters

- `flow`: the `FlowStore` to execute.
- `options.nodeMs`: how long a node shows as running, in ms at speed 1. Default `650`.
- `options.travelMs`: how long a value takes to travel along an edge, in ms at speed 1. Default `560`.

## Returns

A runner object:

- `state`: signal-like accessor of `"idle" | "running" | "paused" | "done" | "error"`.
- `speed`: a signal (default 1). The waits are divided by it, so 2 is twice as fast; change it at any time.
- `timeline()`: the run record, one `TimelineEntry` per executed node: `node`, `label`, `start`, `end`, `status`, `value`,
  `error` (times in ms from the start of the run).
- `elapsed()`: the clock of the current run in ms, live while it runs.
- `run()`: start (or restart) a run; returns a promise that resolves with how it ended (`"done"`, `"error"`, or `"idle"` if
  reset).
- `pause()` / `resume()`: pause happens before the **next** node starts; the node already running finishes.
- `step()`: run exactly one node, then stay paused. When idle it starts a run that is paused after the first node.
- `reset()`: stop, and clear status, errors, counts, timeline and clock.

## How it works

Order: the nodes with no incoming edge go first; a node runs once **every** incoming edge has delivered, either a value or
"skipped" from a branch that did not fire. For each node the runner sets its status (`queued`, `running`, `done`, `error`,
`skipped`), waits `nodeMs`, then calls `type.run({ node, data, inputs, input, signal })`. `inputs` is keyed by input port id;
`input` is the first arrived value. `run` may be async. What it returns goes to every output edge, unless it is
`emit({ port: value })`, which sends only the named ports. If every input of a node was skipped, the node is skipped. If
`run()` throws, the node gets status `error`, its message is saved, and what follows is skipped; the run ends as `"error"`.

Every wait uses the motion engine's clock, so the global animation speed and "pause all" also slow down or stop a run.

## Example

```tsx
import { createFlow, createFlowRunner } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow, { nodeMs: 400 });

// Your own button instead of FlowControls.
<button on:click={() => runner.run()}>{() => (runner.state() === "running" ? "Running…" : "Run")}</button>
<span>{() => `${runner.timeline().length} nodes in ${Math.round(runner.elapsed())} ms`}</span>
```

## Common mistakes

- Calling `run()` again during a run: it restarts from scratch (the old run stops).
- Reading `runner.state` without calling it: it is an accessor, call it in a reactive place.
- Side effects in `run()` that you cannot repeat: runs are repeatable (Run, Step, Reset), so keep `run()` safe to call again.
