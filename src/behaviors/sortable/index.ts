// march/behaviors/sortable — generic drag and drop of items: reorder a list, a row or a grid, move items between
// containers of one group, and nested containers (the innermost one under the pointer takes the drop). Pointer (on
// the drag behavior: threshold, capture, Escape, edge auto-scroll, long press on touch) and keyboard (Space lifts,
// the arrows move, Space drops, Escape puts back; announced). The app owns its data: `onDrop` reports the move,
// `reorder` / `applyDrop` / `applyTreeDrop` apply it, and the items glide to their new places on the motion engine.
//   sortable(list, { onDrop: (d) => $items = reorder($items, d.fromIndex, d.index) })
//   <ul data-sort-id="todo" use:sortable={{ group: "board", onDrop }}>
export { sortable, dropIndex, reorder, applyDrop, applyTreeDrop } from "./sortable.ts";
export type { SortableOptions, SortDrop, SortItem, SortAxis, SortableLabels } from "./sortable.ts";
