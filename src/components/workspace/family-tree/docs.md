# FamilyTree

Generations top-down in a zoomable view. A family is a person and their partners side by side, joined by a line;
their children hang below the couple. Each card shows a photo (or initials), the name and the years. Choosing someone
lights up their line — ancestors above, descendants below. Families fold with the count badge, every card glides on
the motion engine, and `focus` brings a person into view.

```tsx
import { FamilyTree, type FamilyPerson } from "march/workspace";

let $who: string | null = null
const elders: FamilyPerson = { id: "ali", name: "Ali Kaya", born: 1940, died: 2012,
  partners: [{ id: "ayse", name: "Ayşe Kaya", born: 1944 }],
  children: [{ id: "mehmet", name: "Mehmet", born: 1966, children: [{ id: "can", name: "Can", born: 1995 }] }] }
<FamilyTree data={elders} bind:selected={$who} focus={$who} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `data` | `FamilyPerson` · `FamilyPerson[]` | | `{ id, name, born, died, avatar, color, partners, children }` |
| `selected` / `bind:selected`, `onSelect` | `string` / `(person) => void` | | click, Enter or Space chooses |
| `focus` | `string` | | brings that person into view (centred), opening folded families above |
| `person` | `(p, { generation, partner, selected, lineage }) => node` | photo · name · years | own card content |
| `cardSize` | `[w, h]` | `[168, 64]` | one person's card, px |
| `counts` | `boolean` | `true` | the badge that folds a family's children |
| `controls` | `boolean` | `true` | the zoom bar |
| `labels` | `{ tree, years(born, died), partnerOf(name), expand(n), collapse }` | translated | every text |
| `motion` | `boolean` | `true` | `false`: cards jump instead of gliding |
| `class` | | | |

## Accessibility

The cards are a `tree` named "Family tree": every person is a `treeitem` with `aria-level` (their generation),
`aria-selected`, and on the head of a family `aria-expanded`. Its name says the name, the years in words ("born 1940,
died 2012") and, for a partner, whose partner they are. One Tab stop; Down goes to the first child family (or opens a
folded one), Up to the parents, Right / Left to the next / previous person in reading order (partners, then
siblings; mirrored in RTL), Home / End, `-` folds and `+` opens a family, Enter or Space chooses. The fold badges are
mouse shortcuts out of the tab order. The chosen line is marked by a border and line weight, not colour alone. With
reduced motion or `motion={false}` cards jump.

## Composed of

ZoomPan (zoom, pan, fit), Avatar (photo or initials), Badge (children count that folds); the shared tree layout
(`../tree-layout.ts`: a family is one wide node) and glide (`../structure.ts`) on the motion engine.
