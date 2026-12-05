import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "NutritionLabel",
  status: "experimental",
  category: "life",
  since: "0.4.0",
  summary: "What a portion holds, in three looks: the boxed facts panel with the share of the daily reference, front-of-pack traffic lights (low / medium / high in words and colour) or Progress bars that fill; per serving or per 100 g; EU reference intakes or US daily values.",
  composedOf: ["Progress", "Segmented"],
  behaviors: ["motion engine (play)"],
});
