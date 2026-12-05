# DependencyTree

What a package (or a task, a service) depends on, as an indented tree with guide lines. Each row shows a status dot,
the name, the version, a note and a status (outdated, vulnerable, missing, dev or your own). A package met a second
time is marked "deduped" and not repeated (its link jumps to the first one); a package that depends on itself through
others is flagged "cycle" and stops there. A summary counts packages, repeats, cycles and statuses; the filter keeps
the path to every hit; choosing a row shows its path from the root as breadcrumbs ("why is this here?").

```tsx
import { DependencyTree } from "march/workspace";

<DependencyTree data={{ name: "shop", version: "1.0.0", dependencies: [
  { name: "router", version: "4.2.0", status: "outdated", note: "^4.0.0", dependencies: [{ name: "tslib", version: "2.6.2" }] },
  { name: "charts", version: "3.1.0", status: "vulnerable", dependencies: [{ name: "tslib", version: "2.6.2" }] },
] }} depth={2} onSelect={(p) => console.log(p.path.join(" › "))} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `data` | `Dependency` · `Dependency[]` | | `{ name, version, status, note, dependencies }` |
| `depth` | `number` | `1` | levels open at first |
| `statuses` | `Record<key, { label, tone }>` | ok, outdated, vulnerable, missing, dev | merged over the built-in ones; `tone` of the dot |
| `filter` / `bind:filter` | `string` | | keeps the path to every hit, highlighted |
| `onSelect` | `(pick) => void` | | `{ dependency, path, deduped, cycle }` |
| `toolbar` | `boolean` / accessor | `true` | filter, expand all, collapse all |
| `summary` | `boolean` / accessor | `true` | the counts line |
| `dedupe` | `boolean` | `true` | `false` repeats every package in full |
| `height` | px · `"fill"` | `360` | the tree's height (it is virtual: thousands of rows stay fast) |
| `meta` | `(dep, pick) => node` | version · note · status · flags | own row trail |
| `labels` | `{ tree, filter, expandAll, collapseAll, deduped, cycle, goToFirst, packages(n), repeats(n), cycles(n), path }` | translated | every text |
| `motion` | `boolean` | `true` | opening and landing animations |
| `class` | | | |

## Accessibility

The rows are TreeView's `tree` (named "Dependencies") with the full tree keyboard model: Up / Down, Right opens or
goes in, Left closes or goes out (mirrored in RTL), Home / End, type-ahead, Enter. The status is said in words next to
the coloured dot (the dot is decorative), so colour is never the only cue; "deduped" is a link named "Go to the first
one" that moves the cursor there, and "cycle" is a badge in words. The summary is a status line, read when it changes
(a new filter, new data). The path is a breadcrumbs navigation named "Path"; each step jumps back to that package.

## Composed of

TreeView (virtual rows, keyboard, search highlight, guide lines), SearchBox (filter), StatusDot, Badge (cycle,
cycles), Button (deduped link, expand / collapse all), Breadcrumbs (the path).
