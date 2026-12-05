# FilterChipBar

A row of filter chips above a list, a table or search results. Each chip is a toggle with an optional icon and count;
one or many can be on, `bind:value` holds the selection and "Clear all" empties it. Applied filters can carry a remove
button and move to the front; chips pop in one after another and glide when the order changes. Too many chips: the
row scrolls with faded edges and scroll buttons (default), wraps, or keeps the first `max` chips and a "+N" menu.

```tsx
import { FilterChipBar } from "march/workspace";

let $status: string[] = []
<FilterChipBar bind:value={$status} removable selectedFirst options={[
  { value: "open", label: "Açık", icon: "lucide:circle-dot", count: 42 },
  { value: "mine", label: "Bana atanan", count: 7 },
  { value: "urgent", label: "Acil", tone: "danger", count: 3 },
]} />
<FilterChipBar multiple={false} overflow="menu" max={4} options={categories} onChange={([c]) => load(c)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `options` | `{ value, label, icon, count, disabled, tone }[]` | | the filters |
| `value` / `bind:value` | `string[]` (multiple) · `string \| null` (single) | `[]` | the selection |
| `onChange` | `(values: string[]) => void` | | always a list |
| `multiple` | `boolean` | `true` | `false`: one at a time; pressing it again turns it off |
| `counts` | `boolean` | `true` | each filter's count after its label (compact numbers) |
| `removable` | `boolean` | `false` | selected chips get a remove button |
| `selectedFirst` | `boolean` | `false` | selected chips move to the front (they glide) |
| `clearAll` | `boolean` | `true` | "Clear all" while something is selected |
| `overflow` | `scroll` · `wrap` · `menu` | `scroll` | faded edges and scroll buttons, wrapping, or a "+N" menu |
| `max` | `number` | `5` | with `menu`: chips that stay in the row (selected ones always stay) |
| `size` | `sm` · `md` | `md` | chip size |
| `labels` | `{ bar, clearAll, more(n), back, forward, remove(label) }` | translated | every text |
| `icons` | `{ back, forward }` | chevrons | scroll button icons (an icon, a node, `false`) |
| `motion` | `pop` · `fade` · `none` · `false` · `(chip, index) => …` | `pop` | how chips appear and move |
| `class` | | | |

## Accessibility

The bar is a `toolbar` named "Filters" (translated, `labels.bar`): one Tab stop, the arrow keys move between chips
(mirrored right to left), Home / End jump to the ends. Each chip is a button with `aria-pressed`; its count is part of
its name. Delete or Backspace on a selected chip takes the filter off, and after any change the keyboard stays on the
same chip. Remove buttons are named "Remove filter Open". The scroll buttons are for pointers only (`tabindex="-1"`):
keyboard focus scrolls the row by itself. The "+N" menu is a Menu with checked items. With reduced motion or
`motion={false}` chips appear and move without animation.

## Composed of

Chip (each filter), Button (Clear all), IconButton (scroll buttons), Menu (the "+N" overflow), the roving-focus
behavior and `play` on the motion engine.
