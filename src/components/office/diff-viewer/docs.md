# DiffViewer

What changed between two texts or two JSON values, side by side (`split`) or in one column (`inline`). The diff is
`march/diff` (Myers' algorithm in linear space, the same engine `march/git` uses), with word or character highlights
inside a changed line, syntax colours from the shared tokenizer, and long unchanged runs folded into "show N hidden
lines". A navigator, `n` / `p` (or Alt+↓ / Alt+↑) and the mini-map move between changes; review mode accepts or rejects
each change and hands back the resulting text.

```tsx
import { DiffViewer } from "march/office";

<DiffViewer before={oldCode} after={newCode} lang="ts" />
<DiffViewer before={v1} after={v2} json view="inline" />                    // JSON: sorted keys, only real changes
<DiffViewer before={draft} after={edited} review onReview={(d, text) => save(text)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `before` / `after` | string / JSON value / accessor | — | the two sides |
| `json` | boolean | when a side is not a string | written with sorted keys and two spaces |
| `lang` | string | — (`"json"` with `json`) | syntax colours: `ts`, `js`, `css`, `html`, `json`, `md`… |
| `view` / `bind:view` | `"split"` / `"inline"` | `"split"` | `onView(view)` when the toolbar changes it |
| `context` | number | `3` | unchanged lines kept around a change |
| `folding` | boolean | `true` | fold long unchanged runs |
| `wrap` | boolean | `false` | wrap long lines (else they scroll) |
| `ignoreWhitespace` / `ignoreCase` | boolean | `false` | compare without them |
| `granularity` | `"word"` / `"char"` / `"none"` | `"word"` | highlights inside a changed line (only for lines that stayed alike) |
| `lineNumbers` / `minimap` | boolean | `true` | |
| `toolbar` | boolean / `("titles" \| "stats" \| "view" \| "wrap" \| "whitespace" \| "nav")[]` | `true` | |
| `review` | boolean | `false` | accept / reject per change |
| `decisions` / `bind:decisions` | `{ [change]: "accept" \| "reject" }` | `{}` | `onReview(decisions, text)` after each |
| `height` | CSS length | content | scroll area height |
| `asyncFrom` / `maxRows` | number | `4000` / `3000` | big inputs: compared in slices / drawn in parts |
| `renderLine` | `(text, side, line) => node` | colours + marks | your own line content |
| `empty` | node / `false` | a short note | shown when the sides are equal |
| `labels` | `DiffViewerLabels` | translated | every text, plus spoken `stats(a, r)` and `at(i, n, hunk)` |
| `motion` | `true` / `false` / easing / `{ duration, easing, stagger }` / `(el, effect) => …` | `true` | effects: `morph` (FLIP), `enter`, `unfold`, `pulse`, `collapse`, `settle` |
| `api` | `(api) => void` | — | `go(i)`, `next()`, `prev()`, `hunks()`, `lines()`, `result()`, `expandAll()` |
| `class` | class | — | parts: `m-dv-bar`, `m-dv-rows`, `m-dv-row`, `m-dv-num`, `m-dv-text`, `m-dv-mark`, `m-dv-gap`, `m-dv-map`, `m-dv-review` |

`stableJson(value)` and `applyDecisions(lines, hunks, decisions)` are exported too, and the parts (`ChangeNav`,
`DiffGap`, `DiffMinimap`, `DiffStats`, `paint`, `flip`, `motionSpec`) for views of your own (MergeResolver uses them).

## Accessibility

The rows are a list; every line carries a spoken prefix ("added line 4:", "removed line 3:"). Moving to a change
announces its position and size; `n` / `p` work while focus is anywhere inside the viewer.
