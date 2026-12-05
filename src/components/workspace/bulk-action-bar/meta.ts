import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BulkActionBar",
  status: "experimental",
  category: "workspace",
  since: "0.4.0",
  summary: "The bar of a selection: how many are selected (rolling count, announced), select all N, clear (Escape too) and the actions, which collapse into a More menu when they do not fit; slides in with the first selection, floating or inline.",
  composedOf: ["OverflowToolbar", "Button", "IconButton", "CountRoll"],
  behaviors: ["motion engine", "pairs with march/behaviors/lasso and march/behaviors/sortable"],
});
