import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TransferList",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "Two lists, available and chosen, side by side: titles with counts, a search and a select-all box per list, checkbox rows, move checked / all buttons, Enter or a double click moves one, drag between the lists and reorder the chosen one (Alt + arrows too), disabled items, max, own row drawing, empty states; moved items glide, and the lists stack on a narrow screen.",
  composedOf: ["OptionList", "Checkbox", "SearchBox", "IconButton", "Empty"],
  behaviors: ["sortable (drag between the lists, reorder)", "motion engine (glide)"],
});
