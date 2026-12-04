# CodeWalkthrough

A step-by-step code tour, as tutorials and docs show one. The code stays in view (sticky beside the notes, or on top
on narrow screens) while the notes scroll. As a note reaches the middle of the screen its lines light up, the rest
dims, the code scrolls to them and the head says "Step 2 of 5". Prev / next buttons and a press on a note move too.

```tsx
import { CodeWalkthrough } from "march/text";

<CodeWalkthrough lang="tsx" code={source} layout="auto" steps={[
  { lines: "1", title: "Import", body: "Bileşen march/ui'den gelir." },
  { lines: "3-6", title: "Durum", body: <p><code>$count</code> bir sinyaldir: değişince yalnız onu okuyan metin yenilenir.</p> },
  { lines: "8-12", title: "Görünüm", body: "Düğme tıklanınca sayaç artar." },
]} />
```

`parseLines("3-5, 9")` gives the line numbers of a step (a `Set`).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `code` | `string` / accessor | | |
| `lang` | CodeView language | | colours |
| `steps` | `{ lines, title, body }[]` | | `lines`: `"3-5, 9"`, a number or a list; none lights the whole code |
| `step` / `bind:step` | `number` | `0` | the active step |
| `onStepChange` | `(step) => void` | | |
| `layout` | `split` · `stacked` · `auto` | `split` | `auto`: split from `splitFrom` px |
| `splitFrom` | px | `860` | |
| `dim` | `boolean` | `true` | dim the other lines |
| `lineNumbers` | `boolean` | `true` | |
| `scrollSync` | `boolean` | `true` | the note in the middle of the screen becomes active |
| `labels` | `{ step, prev, next }` | translated | `step` may be `(n, total) => text` |
| `motion` | `boolean` | `true` | `false`: no fades, no smooth scrolling |
| `class` | | | |

CSS: `--m-walk-top` (sticky offset under a fixed top bar), `--m-walk-gap` (space between notes).

## Accessibility

The notes are an ordered list; the active one has `aria-current="step"`. Each note is focusable, and focusing it makes
it active (keyboard readers move through the code with Tab); the prev / next buttons are named and disabled at the
ends. A polite live region says "Step 2 of 5: title" when the step changes. Dimming never hides code (it stays
readable and selectable). With reduced motion or `motion={false}` nothing fades and scrolling jumps.

## Composed of

CodeView (the code, read-only, as text), IconButton (prev / next); `whenVisible` (scroll sync), `whenMedia`,
`scrollIntoArea`, `play` on the motion engine.
