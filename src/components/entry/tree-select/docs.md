# TreeSelect

Pick from a hierarchy — departments, regions, categories — in a field that opens a tree. One node by default; with
`multiple`, several with checkboxes: checking a parent checks every node under it, a partly checked branch shows the
mixed dash, and the field shows the topmost fully checked nodes as removable chips ("Marmara" rather than its eleven
cities), "+N" after `maxChips`. A filter keeps the path to every hit with the matches marked, and on opening the tree
is expanded to the chosen nodes and scrolled to the first. New chips pop in on the motion engine.

```tsx
import { TreeSelect } from "march/entry";

const regions = [
  { id: "marmara", label: "Marmara", children: [{ id: "ist", label: "İstanbul" }, { id: "brs", label: "Bursa" }] },
  { id: "ege", label: "Ege", children: [{ id: "izm", label: "İzmir" }, { id: "mgl", label: "Muğla" }] },
];
let $city = "izm"
let $cities: string[] = ["ist", "brs"]
<TreeSelect nodes={regions} bind:value={$city} leavesOnly />
<TreeSelect nodes={regions} multiple bind:value={$cities} maxChips={2} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `nodes` | `TreeViewNode[]` / accessor | | `{ id, label, children?, icon?, meta?, disabled? }` (the nodes of TreeView) |
| `value`, `bind:value` | `string \| null` · `string[]` | `null` · `[]` | the chosen id, or with `multiple` the checked ids (signal, or `value` + `onChange` too) |
| `multiple` | `boolean` | `false` | checkboxes, several nodes, the panel stays open; a footer with the count and Done |
| `cascade` | `boolean` | `true` | with `multiple`: parents check their enabled leaves and show mixed; the value holds leaves. `false`: every box alone |
| `leavesOnly` | `boolean` | `false` | one choice: branches only open |
| `search` | `boolean` | `true` | the filter (keeps the path to hits, marks them) |
| `maxChips` | `number` | `3` | chips before "+N" |
| `placeholder` | `string` | "Choose…" | the field while empty |
| `clearable` | `boolean` | `true` | a clear button while something is chosen |
| `height` | `number` | `280` | px height of the tree |
| `icons` | `boolean` | `true` | folder / file icons (one choice; the checkbox takes their place with `multiple`) |
| `renderChip` | `(node) => node` | label | a chip's text |
| `removeIcon`, `clearIcon` | icon / `false` | × | a chip's remove button (`false` hides it), the clear icon |
| `size` | `sm` · `md` | `md` | |
| `motion` | `pop` · `fade` · `none` · `false` · `(el) => playback` | `pop` | how a new chip comes in; off also stills the tree's own animations |
| `labels` | `TreeSelectLabels` | translated | placeholder, search, clear, tree, remove, more, moreName, selected, done, empty, noMatch |
| `onOpenChange` | `(open) => void` | | the panel opened or closed |
| `disabled`, `readonly`, `invalid`, `name`, `id`, `aria-label`, `labelledby`, `describedby`, `class` | | | as on every control; `readonly` lets the tree be browsed but not change |

## Accessibility

The field's button has `aria-haspopup="dialog"` and `aria-expanded`; with several chosen a given `aria-label` gets the count ("3
selected"). The panel is a dialog with the filter (↓ goes to the tree) and a `tree` (TreeView's full keyboard: ↑ ↓ Home
End, → / ← open and close, type-ahead, aria-activedescendant). Enter or Space chooses the cursor row; with `multiple` the
fully checked nodes are `aria-selected` and the drawn boxes are decoration. Chips are a list; each remove button is
named "Remove <label>"; "+N" is named "N more". Escape or a press outside closes, and focus returns to the field. With
reduced motion or `motion={false}` chips appear without movement.

## Composed of

Popover (the panel), TreeView (the tree), SearchBox (the filter), Checkbox (the row boxes), Chip (the chosen nodes),
Badge (+N), Button (the field, Done), IconButton (clear).
