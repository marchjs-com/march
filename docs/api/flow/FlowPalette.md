`FlowPalette` is the shelf of node types next to a `FlowCanvas`: a searchable list of cards grouped by category, from which
people drag (or click) the nodes they want onto the canvas. It reads the types from the flow store, and it adds nodes
to that store, so you wire it with one prop.

## When to use

Beside any `FlowCanvas` where users create nodes. If your flow has a fixed set of nodes and users only connect them, you do
not need it. For adding nodes from the context menu, the canvas already has "Add" items built from the same types.

## Props

- `flow` (required): the flow store that new nodes are added to (and whose view decides where they land).
- `types`: the types to offer; default every type of the flow. Pass a subset to show a filtered palette.
- `snap`: grid step used when dropping, a number (default `16`). Match the canvas's `snap`.
- `search`: show the search box (default `true`). Search matches the type's label, description and category.
- `categories`: show category titles (default `true`). Types without a `category` are listed without a title.
- `descriptions`: show the description line of a card (default `true`).
- `grip`: the grip dots at the end of a card (default `true`).
- `renderCard`: `(type) => node`, your own card content. The card stays a button, so drag, click and Enter still work.
- `empty`: what a search without a match shows: `true` (default text), `false` (nothing) or your own node.
- `motion`: tilt of the dragged card, its melt into the canvas and its fly-back (default `true`).
- `labels`: `region` (default "Node types"), `search`, `hint` (the screen reader hint of a card) and `empty`.
- `onAdd(id, type)`: called after a node is added, with the new node's id.
- `class`: extra classes on the root (`m-flowpal`).

## How it works

Each card is a button. **Drag** it: after 5 px a copy of the card floats under the pointer in the "drag" layer; over the canvas
it highlights, and when released the node is created at that point, snapped to the grid, and the card melts away. Released outside
the canvas, the card flies back and nothing is added. **Click** or press **Enter** / Space: the node is added in the middle of the
current view; repeated keyboard adds fan out by 24 px so they do not stack. The new node is selected, and the store records the add
as one undo step. The list filters as you type.

## Example

```tsx
import { createFlow, FlowCanvas, FlowPalette } from "march/flow";

const flow = createFlow({ types, doc });

<div class="editor">
  <FlowPalette
    flow={flow}
    snap={16}
    descriptions={false}
    labels={{ search: "Find a step" }}
    onAdd={(id) => flow.view.peek()?.focusNode(id)}
  />
  <FlowCanvas flow={flow} snap={16} />
</div>
```

## Accessibility and keyboard

The palette is a `region` ("Node types"), the search box is labelled, every card is a button named by the type's label
and description, with a hidden hint: "Drag onto the canvas, or press Enter to add it in the middle". Tab walks the cards;
Enter adds the focused one.

## Common mistakes

- Using different `snap` values on the palette and the canvas: dropped nodes land off the canvas grid.
- Mounting the palette without a mounted canvas: clicks then add at the origin because there is no view to ask for the middle.
- Putting `renderCard` content that has its own buttons: the card itself is a button, so nested controls are invalid.
