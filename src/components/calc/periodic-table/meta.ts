import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PeriodicTable",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "The periodic table: 118 elements on their grid with the f-block rows, coloured by category, block or state; category chips and a search dim the rest, highlight marks a lesson's elements; a chosen cell opens its card (symbol, name, facts); arrow keys move by position; the cells wave in.",
  composedOf: ["SearchBox", "Chip", "KeyValue", "IconButton"],
  behaviors: ["motion engine (play)"],
});
