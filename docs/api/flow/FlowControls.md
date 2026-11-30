`FlowControls` is the control bar for running a flow: a Run / Pause / Resume button, Step and Reset buttons, a speed switch,
a state chip (Ready, Running, Paused, Finished), a clock and an "n / m nodes" counter. It drives a runner from
`createFlowRunner`; the canvas shows the result, so pressing Run makes nodes glow and dots travel along the edges.

## When to use

Put it next to or above a `FlowCanvas` whenever the user should be able to run the flow they are building. Every part can be
turned off, so you can also use it as a minimal "Run" button. If you need a different control surface (a menu, a
shortcut), skip it and call the runner's methods yourself.

Add `timeline` to show `FlowTimeline` (the run record as bars) under it, or place `FlowTimeline` elsewhere.

## Props

- `runner` (required): from `createFlowRunner(flow)`.
- `flow`: the flow store. Only needed for the node counter and for the timeline's click-to-focus.
- `speeds`: speed choices of the switch, default `[0.5, 1, 2, 4]` (shown as `0.5×`, `1×` …); `false` hides the switch.
- `timeline`: show `FlowTimeline` under the buttons. Default `false`.
- `step`, `reset`, `status`, `clock`, `count`: each hides one part when `false` (all default `true`). The counter also
  needs `flow`.
- `icons`: your own icons for `run`, `pause`, `step`, `reset`: an icon, a string or a node each.
- `labels`: own texts: `toolbar`, `run`, `pause`, `resume`, `step`, `reset`, `speed`, the states `ready`, `running`, `paused`,
  `finished`, `failed` and `count(done, total)`.
- `class`: extra classes on the root (`m-flowctl`).

## How it works

The primary button changes with the state: **Run** when idle, finished or failed, **Pause** while running, **Resume**
when paused (a click calls `run()`, `pause()` or `resume()`). **Step** runs one node and stays paused, and is disabled while
the flow is running. **Reset** stops and clears the run, and is disabled while idle. The speed switch writes `runner.speed`.
The chip is `neutral` (Ready), `primary` (Running), `warn` (Paused), `success` (Finished) or `danger` (Finished with
errors). The clock shows `runner.elapsed()`, and the counter shows how many nodes have status `done`.

Everything is read from signals, so the bar never re-renders; only the changed text or class updates. The status group
is a live region (`role="status"`).

## Example

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow);

<section class="editor">
  <FlowControls runner={runner} flow={flow} timeline speeds={[1, 2]} labels={{ run: "Test run" }} />
  <FlowCanvas flow={flow} />
</section>
```

## Accessibility and keyboard

The bar is a toolbar named "Run controls" (`labels.toolbar`); Tab moves into it, and the Run button is a native button
with `aria-keyshortcuts="Space"`. The icon buttons carry text labels, the speed switch is a named segmented control, and the
state chip is announced politely as it changes.

## Common mistakes

- Forgetting `flow` and expecting the counter: without it only the buttons, clock and state show.
- Creating the runner inside the render function that runs again; create it once, with the store.
- Expecting `labels.run` to rename the "Resume" text: that has its own `resume` label.
