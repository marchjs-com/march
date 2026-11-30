`FlowCanvas` is a node editor: an endless, pannable and zoomable board on which people place **nodes** (small cards with
inputs, outputs and form fields), connect their ports with **edges**, group them and move them around. It is the right
tool for workflow builders, automation tools, data pipelines and any "boxes and arrows" document. It draws a flow
store; it does not own the data.

## When to use

- Boxes connected by arrows that the **user** edits: automations, pipelines, state machines, visual programming.
- Not for a fixed diagram that only needs to be drawn (a chart or an SVG is lighter), and not for tree or org-chart data
  (use TreeView or a chart).
- Pair it with `FlowPalette` (drag node types in), `createFlowRunner` + `FlowControls` (execute the flow and see it run)
  and `Minimap` (included by default).

## How it works

You create a store with `createFlow({ types, doc })` and give it to the canvas as `flow`. The canvas reads the store's
signals and draws; every user action (move, connect, delete, paste, group, arrange) goes back into the store as one undo
step in the app's UndoManager. Positions and data are separate signals per node, so dragging one node redraws only that
node and its edges.

What the user can do:

- **Pan** by dragging the background with the hand tool (`tool="pan"`), with the middle button, with Space held, with one
  finger on touch, or with the wheel. **Zoom** with Ctrl/⌘ + wheel, pinch, or `+` / `-` (range 25% to 250%).
- **Select** a node by clicking, several with Shift or Ctrl/⌘, or draw a box on empty canvas (`tool="select"`).
- **Connect** by dragging from a port to a port of the other side, or press Enter on one port and Enter on another. Only
  an output to an input, never a node to itself, never a duplicate and never a cycle.
- **Edit fields** inside nodes (text, number, select, toggle) when `fields` is on.
- **Copy / cut / paste / duplicate** (Ctrl/⌘ + C, X, V, D), **group** (Ctrl/⌘ + G; Shift+G ungroups), **undo** (Ctrl/⌘ + Z,
  Shift+Z), **arrange** (Shift+L), **fit** (`0`), right-click or Shift+F10 for the **context menu**.
- With a runner attached: running nodes glow, a failing node shakes and shows its error, values travel along edges as
  moving dots, and a counter on each edge counts values.

Coordinates are logical: `x` grows toward the inline end, so a right-to-left page mirrors the whole drawing.

## Props

- `flow` (required): the `FlowStore` from `createFlow`.
- `snap`: grid step in world units for snapping and the dotted background. Default `16`; `0` turns snapping off and the dots
  fade.
- `minimap`: show the minimap in the inline-end corner. Default `true`; it is hidden on narrow canvases.
- `tool`: what dragging empty canvas does: `"select"` (default, draws a selection box; pan with Space or the middle
  button) or `"pan"`.
- `fields`: show the form controls inside nodes. Default `true`.
- `label`: the accessible name of the canvas (default "Flow editor").
- `controls`: the zoom bar. `true` (default), `false`, or the parts to keep from `"zoom"` (− % +), `"fit"`, `"layout"`.
- `menu`: the context menu. `true` (default), `false`, or `(items, target) => items` that receives the built-in items and
  returns the ones to show.
- `motion`: edge draw-in, moving dots, glow, shake, pop, view and layout tweens. Default `true`; reduced motion turns it off
  regardless.
- `labels`: your own texts for the editor and node role descriptions, the menu and zoom bar, the menu items, port and edge
  names and what is announced (`connected`, `cannotConnect`, `copied(n)`, `deleted(n)`…). Each falls back to the built-in text.
- `class`: extra classes on the root (`m-flow`).

The store also gives you `flow.view` (set by the canvas): `fit`, `zoomBy`, `center`, `toWorld`, `focusNode`, `layout`,
for your own toolbar.

## Example

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls, FlowPalette } from "march/flow";
import { nodeTypes, starterDoc } from "./flow-types";

const flow = createFlow({ types: nodeTypes, doc: starterDoc });
const runner = createFlowRunner(flow);

// A bare canvas with your own menu entry and texts.
export const Editor = () => (
  <div class="editor">
    <FlowPalette flow={flow} />
    <div class="stage">
      <FlowCanvas
        flow={flow}
        snap={16}
        controls={["zoom", "fit"]}
        menu={(items) => [...items, "-", { label: "Export JSON", onSelect: () => save(flow.toJSON()) }]}
        labels={{ deleted: (n) => `${n} removed` }}
      />
      <FlowControls runner={runner} flow={flow} timeline />
    </div>
  </div>
);
```

## Accessibility and keyboard

The canvas is an `application` region with a role description; nodes are focusable groups that announce their run state;
ports are buttons named "Input …" / "Output …"; edge counters are buttons that name both ends and the count. Tab moves
between nodes and ports. Arrow keys move the selection one grid step (Shift: four), or pan when nothing is selected. Delete
removes. Selections, connections, pastes and layouts are announced in a polite live region through the announcer. With reduced
motion there is no draw-in, no moving dots, no glow; the counters still count.

## Common mistakes

- Giving the canvas no size: it fills its parent, so the parent needs a height.
- Creating the flow store inside a render or effect that runs again: create it once.
- Expecting the canvas to run the flow: add `createFlowRunner` and `FlowControls`.
- Using a node id with a dot: `"a.b"` breaks `"node.port"` references, and `validateFlow` rejects it.
