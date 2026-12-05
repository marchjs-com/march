# Cascader

Pick a path through a tree — country → city → district, category → sub-category — from a field that opens columns,
one per level. Hovering or focusing a row opens the next column (→ does too, ← goes back); Enter or a click on a leaf
picks it and closes. The value is the key path; the field shows the labels joined. A search at the top finds every
path at once and marks the matched text. Children can load lazily (`load(node, path)`): the row shows a spinner, and a
failed load offers a retry. `changeOnSelect` lets any level be the value. New columns slide in on the motion engine.

```tsx
import { Cascader } from "march/entry";

const places = [
  { value: "tr", label: "Türkiye", children: [
    { value: "ist", label: "İstanbul", children: [{ value: "kadikoy", label: "Kadıköy" }, { value: "besiktas", label: "Beşiktaş" }] },
    { value: "izm", label: "İzmir" }, // no children: loaded by `load` when it opens
  ] },
];
let $where: string[] = ["tr", "ist", "kadikoy"]
<Cascader options={places} bind:value={$where} load={(node) => api.districts(node.value)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `options` | `CascaderNode[]` / accessor | | `{ value, label, children?, isLeaf?, disabled?, icon?, hint? }` |
| `value`, `bind:value` | `string[]` | `[]` | the key path (also a signal, or `value` + `onChange`) |
| `load` | `(node, path) => Promise<CascaderNode[]>` | | children of a node without `children` (not `isLeaf`), once, when it opens |
| `changeOnSelect` | `boolean` | `false` | any level can be picked (the panel stays open on a branch) |
| `expandTrigger` | `hover` · `click` | `hover` | what opens the next column (focus always does) |
| `search` | `boolean` | `true` | a search over every loaded path |
| `searchLimit` | `number` | `50` | most results |
| `separator` | `string` | `" / "` | between labels in the field and the results |
| `displayRender` | `(labels, nodes) => node` | | the field's text |
| `placeholder` | `string` | "Choose…" | the field while empty |
| `clearable` | `boolean` | `true` | a clear button while something is picked |
| `renderOption` | `(node, { depth, branch, selected, active }) => node` | | the inside of a row |
| `expandIcon`, `clearIcon` | icon / `false` | ›, × | the branch arrow (mirrored in RTL), the clear icon |
| `size` | `sm` · `md` | `md` | the field and the rows |
| `motion` | `slide` · `fade` · `none` · `false` · `(el, depth) => playback` | `slide` | how a new column comes in |
| `labels` | `CascaderLabels` | translated | placeholder, search, clear, panel, loading, noMatch, empty, failed, retry, column |
| `onOpenChange` | `(open) => void` | | the panel opened or closed |
| `disabled`, `readonly`, `invalid`, `name`, `id`, `aria-label`, `labelledby`, `describedby`, `class` | | | as on every control; `readonly` lets the panel be browsed but not change |

## Accessibility

The field is a button (`aria-haspopup="dialog"`, `aria-expanded`) named by its label and showing the path; the panel is
a dialog named "Choose". Each column is a `listbox` named "Level N" with one Tab stop: ↑ / ↓ / Home / End move, focus
opens the row's column, → (← in right-to-left) enters the next column, ← goes back, Enter / Space picks. The path's rows
are `aria-selected`. The search is a combobox: ↑ / ↓ move through the results (aria-activedescendant), Enter picks,
↓ on an empty search goes to the columns. A loading row has a named spinner; a failed load is an alert with a Retry
button. Escape or a press outside closes and focus returns to the field. With reduced motion or `motion={false}` the
columns appear without movement.

## Composed of

Popover (the panel), OptionList (each column and the results), SearchBox (the search), Button (the field, retry),
IconButton (clear), Spinner (loading).
