import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CalcInput",
  status: "experimental",
  since: "0.4.0",
  category: "entry",
  summary: "A number field that is also a calculator: typed arithmetic (+ - * / ^ %, parentheses, locale decimals) with a live result; Enter keeps it, Escape drops it.",
  composedOf: ["TextInput"],
  behaviors: ["motion engine"],
  hubs: [],
});
