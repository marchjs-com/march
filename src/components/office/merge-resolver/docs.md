# MergeResolver

Two people changed the same text; settle every conflict and get one text back. The three-way merge is `march/diff`'s
(`merge3`, the same engine as `march/git`'s merge): runs that merged by themselves fold away, every conflict is a card
with ours and theirs side by side (changed words marked, the base on request), and one press takes ours, theirs, both
(either order) or your own text.

```tsx
import { MergeResolver } from "march/office";

<MergeResolver base={original} ours={mine} theirs={incoming} bind:value={$merged}
  onResolve={(text) => save(text)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `base` / `ours` / `theirs` | string / accessor | — | the common ancestor and the two versions |
| `value` / `bind:value` | string | — | the merged text (open conflicts keep their markers); `onChange(text)` after each decision |
| `onResolve` | `(text) => void` | — | once every conflict is settled |
| `picks` / `bind:picks` | `(Resolution \| null)[]` | `[]` | decisions by conflict: `"ours"`, `"theirs"`, `"both"`, `"both-theirs-first"`, `{ text }` |
| `choices` | list | all | which buttons a conflict offers (`"edit"` opens a text area) |
| `showBase` | boolean | `false` | the base inside each conflict |
| `context` | number | `3` | unchanged lines kept around a conflict |
| `words` | boolean | `true` | mark the changed words between the sides |
| `lang` | string | — | syntax colours |
| `toolbar` / `minimap` | boolean | `true` | progress, navigation, all ours / all theirs; the strip of conflicts |
| `readonly` | boolean | `false` | look only |
| `height` | CSS length | content | scroll area height |
| `labels` | `MergeResolverLabels` | translated | every text, `conflict(n)` and `progress(done, total)` |
| `motion` | like DiffViewer's | `true` | settle, unfold, pulse |
| `api` | `(api) => void` | — | `resolve(i, r)`, `resolveAll(r)`, `go(i)`, `next()`, `prev()`, `text()`, `open()` |
| `class` | class | — | parts: `m-mr-bar`, `m-mr-card`, `m-mr-side`, `m-mr-choices`, `m-mr-resolved`, `m-mr-clean` |

## Keys

`n` / `p` go to the next / previous conflict, `o` / `t` / `b` take ours / theirs / both for the current one; after a
decision the next open conflict comes into view. In the editor Ctrl+Enter saves and Escape cancels.

## Accessibility

Every conflict is a named group ("Conflict 2") that takes focus when you move to it, and its position is announced; each
decision and the running count ("3 of 5 resolved") are read out in a live region. The choice buttons are real buttons,
the editor is a labelled text area, and the progress bar says how many are left.
