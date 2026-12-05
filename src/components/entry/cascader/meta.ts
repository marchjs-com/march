import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Cascader",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Pick a path through a tree (country → city → district) in a Popover of columns: hover, focus or → opens the next column, Enter picks; the value is the key path and the field shows the joined labels; a search over every path with the matched text marked, lazy children through load(node) with a spinner and retry, any level with changeOnSelect, a clear button; new columns slide in.",
  composedOf: ["Popover", "OptionList", "SearchBox", "Button", "IconButton", "Spinner"],
  behaviors: ["motion engine (columns slide in)", "dismiss (through Popover)"],
});
