// march/behaviors/lasso — marquee multi-select: drag on the empty space of a container to draw a box; the items it
// touches are selected (Shift adds, Ctrl / ⌘ toggles), Escape restores, a click on the empty space clears, Ctrl / ⌘ + A
// selects all. The app owns the selection (`selected()`, `onChange(keys)`); BulkActionBar shows what to do with it.
//   lasso(grid, { selected: () => $sel, onChange: (keys) => $sel = keys })
export { lasso, boxesHit, combine } from "./lasso.ts";
export type { LassoOptions, LassoMode } from "./lasso.ts";
