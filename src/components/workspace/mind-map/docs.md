# MindMap

A central topic with branches growing right and left, each first-level branch in its own colour, curved connectors,
in a zoomable view. It edits like an outliner — Enter adds a topic, Tab a subtopic, F2 or a double click renames in
place, Delete removes, Space folds a branch, Ctrl+Z / Ctrl+Y undo and redo — and the arrow keys move to the nearest
topic in that direction. Every change glides: topics move to their new places and new ones grow out of their parent.

```tsx
import { MindMap, type MindNode } from "march/workspace";

let $plan: MindNode = { id: "trip", text: "Kapadokya gezisi", children: [
  { id: "pack", text: "Bavul", children: [{ id: "c", text: "Kalın mont" }] },
  { id: "route", text: "Rota", color: "cat-5" },
  { id: "money", text: "Bütçe", collapsed: true, children: [{ id: "h", text: "Otel" }] },
] }
<MindMap bind:value={$plan} />
<MindMap value={plan} readonly sides="right" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `MindNode` | one central topic | `{ id, text, children, color, collapsed, side }` |
| `onChange` | `(tree) => void` | | after every edit (undo too) |
| `readonly` | `boolean` | `false` | navigation, folding and zoom only |
| `sides` | `both` · `right` · `left` | `both` | `both` balances branches by size; `side: 1 / -1` on a first-level topic pins it |
| `colors` | `ColorToken[]` | `cat-1 … cat-8` | branch colours in order; a topic's `color` wins |
| `onSelect` | `(node) => void` | | a topic got focus |
| `node` | `(node, state) => node` | its text | own topic content; `state`: depth, side, color, collapsed, hidden, active |
| `size` | `(node, depth) => [w, h]` | by text length | a topic's box |
| `controls` | `boolean` | `true` | the zoom bar |
| `labels` | `{ map, central, newTopic, edit, expand(n), added(text), removed(text), undone, redone, hint }` | translated | every text |
| `motion` | `boolean` | `true` | `false`: topics jump instead of gliding |
| `class` | | | |

## Accessibility

The topics are a `tree` named "Mind map" of `treeitem`s with `aria-level`, `aria-posinset`, `aria-setsize` and
`aria-expanded`, and one Tab stop. A hidden description lists the keys. The arrow keys move to the nearest topic in
that direction (so Right goes deeper on the right side and back toward the centre on the left; an arrow pointing into
a folded branch opens it), Home goes to the centre. Enter / Shift+Enter / Tab add, F2 renames (Enter keeps, Escape
cancels), Delete removes, Space folds, Ctrl+Z / Ctrl+Y (⌘ on Mac) undo and redo; added, removed, undone and redone
topics are announced. A folded branch shows a badge with how many topics it hides ("Show 3 topics"). Colours are
never the only cue: depth also changes the shape (filled pill, outlined pill, underline). With reduced motion or
`motion={false}` topics jump.

## Composed of

ZoomPan (zoom, pan, fit), TextInput (rename in place), Badge (a folded branch's count); the shared tree layout
(`mindLayout`, `curvePath`, `nearestBox` in `../tree-layout.ts`) and glide (`../structure.ts`) on the motion engine.
