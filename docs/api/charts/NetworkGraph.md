`NetworkGraph` draws a set of things (nodes) and the relations between them (links): people and who works with whom,
services and which calls which, pages and their hyperlinks. A node is a dot, a link a line between two dots. By default
the layout is a *force simulation*: nodes push each other apart, links pull their ends together, and the picture
settles into clusters that show the structure of the data, with the best connected nodes in the middle. Nodes can be
dragged, the view can be zoomed and panned, and groups are coloured and listed in a legend.

## When to use

- Relations between items where the connection pattern is the point: **NetworkGraph**.
- Flows with amounts between stages: **SankeyChart**; flows between members of one set: **ChordChart**.
- A strict hierarchy (parent and children): a tree view or an org-chart component, not a graph.
- Hundreds of nodes with no visible clusters: a graph becomes a hairball; filter or aggregate first.

## How it works

`NetworkGraph` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Nodes.** `nodes` is a list of rows; `id` (default key `"id"`) is the unique identifier, `label` (`"label"`, else the
  id) the text, `group` (`"group"`) the colour group, `value` (`"value"`) the size. If you give no `nodes`, they are made
  from the ids that appear in `links`.
- **Links.** `links` is a list of rows with `source` and `target` (default keys; each is a node id, or an object with an
  `id`) and an optional `weight` (default key `"value"`, else 1) that sets the thickness and the pull. A link to an
  unknown or hidden node is dropped. Repeated pairs are kept as separate links. `directed` adds an arrowhead at the target end.
- **Size.** A node's radius goes from the smaller to the larger number of `nodeSize` (default `[5, 16]` px) by the
  square root of its value. Without a `value` field, a node's size is its number of links.
- **Layouts.** `layout="force"` (default) runs the simulation; `"circle"` and `"grid"` place the nodes in a ring or a
  grid. Nodes glide between layouts. The simulation steps on the animation clock, stops when it has cooled, restarts
  gently when the data changes and keeps the places of existing nodes; new nodes burst out from the middle. With
  `animate={false}` (or reduced motion) the layout is computed at once without animation.
- **Tuning the simulation.** `charge` (default -160; more negative pushes harder), `linkDistance` (60 px), `linkStrength`
  (0..2, default 1), `center` (pull to the middle, 0..1, default 0.06), `collide` (nodes do not overlap; `true` = 3 px apart, a number = that gap, `false` off).
- **Groups.** Every distinct `group` value gets a palette colour and, when there are two or more, a legend item that hides
  the whole group (and its links). `groupLabels` renames them; `colors` replaces the palette.
- **Labels.** `labels`: `true`, `false` or `"hover"` (the hovered node and its neighbours). The default is `true` up to
  60 nodes and `"hover"` above that. Pointing at a node highlights it and its neighbours.
- **Moving around.** `draggable` (default `true`): drag a node to move and pin it; double click to release it. `zoom`
  (default `true`): wheel or pinch zooms, dragging the background pans, double click or the "Reset view" button fits the
  graph again. The view fits the graph when the layout comes to rest, unless you moved it yourself.

## Props

- `nodes`, `links`, `id`, `label`, `group`, `value`, `source`, `target`, `weight` — data (above).
- `layout`, `charge`, `linkDistance`, `linkStrength`, `center`, `collide` — layout.
- `nodeSize`, `labels`, `directed`, `groupLabels` — look.
- `zoom`, `draggable` — interaction.
- `format` — value format for tooltip and table (default `"number"`).
- `tooltip` — `true` (default), `false` or `(node) => content`.
- `legend` — shown by default with two or more groups; `false` hides it.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width`, `height` (default 360), `export` — shared chart props.

## Events

- `onSelect(node)` — click on a node, or Enter / Space on the focused one. `node` is
  `{ id, label, group, value, degree, neighbors, datum, index }`: `degree` is the number of its links, `neighbors` the ids
  of connected nodes, `datum` your row (`undefined` when nodes came from the links).

## Example

```tsx
import { NetworkGraph } from "march/charts";

function Team() {
  let $layout: "force" | "circle" = "force";
  let $who = "";
  const people = [
    { id: "ada", team: "Core", seniority: 9 },
    { id: "bob", team: "Core", seniority: 4 },
    { id: "cem", team: "Web", seniority: 6 },
    { id: "dina", team: "Web", seniority: 3 },
    { id: "eli", team: "Ops", seniority: 5 },
  ];
  const works = [
    { from: "ada", to: "bob", hours: 12 }, { from: "ada", to: "cem", hours: 4 },
    { from: "cem", to: "dina", hours: 9 }, { from: "bob", to: "eli", hours: 3 },
    { from: "dina", to: "eli", hours: 2 },
  ];
  return (
    <div>
      <button on:click={() => ($layout = $layout === "force" ? "circle" : "force")}>Switch layout</button>
      <NetworkGraph
        nodes={people} links={works} group="team" value="seniority" source="from" target="to" weight="hours"
        layout={$layout} height={380} onSelect={(n) => ($who = `${n.label} knows ${n.neighbors.join(", ")}`)}
        title="Who works with whom"
      />
      <p>{$who}</p>
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys move to the nearest node in that
direction, Home / End go to the first / last node, Enter or Space selects the focused node, `+` / `-` zoom, `0` resets
the view, Escape clears the focus and then resets the view. A hidden table lists every node with its group, value and
number of links. Since the layout is not a reading order, the table is the faithful text form of the graph.

## Common mistakes

- Links that name ids not in `nodes`: they are silently dropped; check spelling and types (`1` and `"1"` are the same id, strings).
- Duplicate node ids: ids must be unique, links and positions are matched by id.
- Expecting stable coordinates: the simulation decides the places; use `layout="circle"` or `"grid"` for fixed positions.
- Thousands of nodes: the simulation runs in the browser on the main thread; reduce the data first.
