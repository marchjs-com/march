# OrgChart

A people tree: photo, name, title, team and how many report to each person, drawn top-down (or left to right) in a
zoomable view. Subtrees collapse and expand with the count badge or the arrow keys, and every card glides to its new
place. Search lights up the people it finds and brings the first into view; the selected person's chain of managers
lights up. With `onMove`, people change managers: grab a photo and drop it on the new manager.

```tsx
import { OrgChart, type OrgPerson } from "march/workspace";

let $who: string | null = null
const ceo: OrgPerson = { id: "ada", name: "Ada Yılmaz", title: "Genel Müdür", reports: [
  { id: "burak", name: "Burak Kaya", title: "CTO", color: "cat-2", reports: [{ id: "can", name: "Can Demir", title: "Geliştirici" }] },
  { id: "ece", name: "Ece Tan", title: "CFO", color: "cat-4" },
] }
<OrgChart data={ceo} depth={2} bind:selected={$who} onMove={(id, to) => $org = moveUnder($org, id, to)} />
```

The chart never changes your data: `onMove(id, managerId)` reports the move, you update `data`, and the cards glide.
The layout is exported too (`tidyTree`, `mindLayout`, `elbowPath`, `curvePath`, `nearestBox`) for your own drawings.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `data` | `OrgPerson` · `OrgPerson[]` | | `{ id, name, title, avatar, team, color, reports }` |
| `direction` | `down` · `right` | `down` | `right` grows to the inline end (mirrored in RTL) |
| `collapsed` / `bind:collapsed` | `string[]` | `[]` | ids whose reports are hidden |
| `depth` | `number` | all | levels shown at first below the top |
| `selected` / `bind:selected`, `onSelect` | `string` / `(person) => void` | | click, Enter or Space chooses |
| `onMove` | `(id, managerId) => void` | | turns on re-parenting (drag a photo; Ctrl+X, arrows, Enter) |
| `node` | `(person, state) => node` | photo · name · title · team | own card content; `state`: depth, reports, collapsed, selected, onPath, matched |
| `nodeSize` | `[w, h]` | `[216, 72]` | card size, px |
| `gap`, `levelGap` | px | `20`, `56` | between colleagues, between levels |
| `counts` | `boolean` | `true` | the count badge that shows / hides reports |
| `toolbar` | `boolean` | `true` | search, expand all, collapse all |
| `controls` | `boolean` | `true` | the zoom bar |
| `labels` | `{ chart, search, expandAll, collapseAll, expand(n), collapse, reports(n), found(n), picked(name), moved(name, manager), cancelled, grab }` | translated | every text |
| `motion` | `boolean` | `true` | `false`: cards jump instead of gliding |
| `class` | | | |

## Accessibility

The cards are a `tree` (named "Organization chart") of `treeitem`s with `aria-level`, `aria-posinset`,
`aria-setsize`, `aria-expanded` and `aria-selected`, and one Tab stop. Up and Down move in drawing order, Right opens
a closed person or goes to their first report, Left closes or goes to the manager (both mirrored in RTL), Home / End,
`*` opens every colleague, Enter or Space selects. Each card's name says the name, title, team and "4 reports". The
focused card is panned into view. Re-parenting has a keyboard way: Ctrl+X (⌘X) picks the person up, the arrows go to
the new manager (a valid target is marked), Enter drops, Escape cancels; each step is announced. Search results are
announced ("3 found"). The count badges are mouse shortcuts (out of the tab order: the arrow keys do the same). The
zoom view keeps its own keys when it has focus (+ − 0, arrows). With reduced motion or `motion={false}` cards jump.

## Composed of

ZoomPan (zoom, pan, fit and its bar), Avatar, Badge (the report count that toggles), SearchBox, Button (expand /
collapse all); the shared tree layout (`../tree-layout.ts`) and glide (`../structure.ts`) on the motion engine; the
drag behavior and its ghost for re-parenting.
