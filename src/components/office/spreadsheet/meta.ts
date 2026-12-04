import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Spreadsheet",
  status: "experimental",
  since: "0.4.0",
  summary: "A spreadsheet on DataGrid and march/sheet: formulas with a dependency graph (incremental recalculation, #CYCLE!), Turkish numbers, dates, percent and currency, a formula bar with a name box, range selection by keys and drag, a fill handle that repeats or continues a series, TSV copy / paste that moves formulas, bold / italic / strikethrough, number formats and decimals, row / column insert and delete, sum / average / count of the selection, undo; changed values tick, the frame glides, the references of a formula light up. With march/collab several people edit one sheet and see each other's cursors.",
  category: "office",
  composedOf: ["DataGrid", "TextInput", "IconButton", "Menu", "UndoRedo", "ContextMenu"],
  behaviors: ["motion engine (play: frame glide, value tick)", "pointer drag (range, fill handle)", "list-nav moveCursor (arrows, Home / End, Page Up / Down)", "march/sheet (engine)", "march/collab (ops per cell, presence)", "undo history (managers/undo)"],
  hubs: [],
});
