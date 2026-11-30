`FlowTimeline` shows the record of a flow run as bars on a time axis: one row per executed node, in the order they ran, with
the node's number, name, start and duration. While a run is going a playhead moves along the axis and the running node's
bar breathes. It answers "what ran when, and which step was slow?".

## When to use

- Under or beside the canvas to inspect a run (`FlowControls` shows it with its `timeline` prop).
- When users need to compare the timing of nodes, or to find the one that failed (its bar is marked and its error is
  in the row's accessible name).
- Not a log of values: it records times, status and errors, not the data that flowed.

## Props

- `runner` (required): the runner from `createFlowRunner`; the rows are its `timeline()`.
- `flow`: the flow store. With it, clicking a row focuses that node on the canvas (`flow.view.focusNode`). Without it rows are
  disabled.
- `axis`: the time axis with ticks and playhead. Default `true`; `false` removes it.
- `empty`: what shows before the first run: `true` (default text "Run the flow to record its timeline."), `false` (nothing) or
  your own node.
- `motion`: rows fade in and the running bar breathes. Default `true`; reduced motion turns it off.
- `labels`: `region` (the region name, default "Run timeline"), `empty` (the text before the first run) and `row(start, duration)`
  (what a row says after its node's name).
- `class`: extra classes on the root (`m-flowtl`).

## How it works

The axis spans at least 1.5 s, or the run's longest end, plus 8%, so a short run is not stretched to the full width. Ticks
fall every 500 ms, 1 s, 2 s or 4 s depending on the span. Each bar starts at the node's `start` and ends at its `end`; a node
that is still running ends at the current clock. A skipped node shows "—" for its duration and a thin bar. A row's number
badge is green for done, red for error and neutral otherwise. Rows are keyed by node id.

## Example

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls, FlowTimeline } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow);

<div class="editor">
  <FlowControls runner={runner} flow={flow} />
  <FlowCanvas flow={flow} />
  <FlowTimeline runner={runner} flow={flow} labels={{ region: "Last run" }} />
</div>
```

## Accessibility and keyboard

It is a `region` named by `labels.region`. Each row is a list item with a button-like row whose accessible name is the node
label, its start and duration, and the error text if any. Rows are focusable when `flow` is given; Enter or click moves the
canvas to that node. The bars themselves are decorative (`aria-hidden`).

## Common mistakes

- Expecting rows to appear for a flow that has not run: it shows the empty text until the runner records its first node.
- Omitting `flow` and wondering why clicking does nothing.
