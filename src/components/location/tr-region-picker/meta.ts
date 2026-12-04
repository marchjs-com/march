import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TrRegionPicker",
  status: "experimental",
  since: "0.4.0",
  summary: "Chained, Turkish-aware İl → İlçe → Mahalle picker: 81 provinces with plate codes, all 973 districts loaded on first use, neighbourhoods from a hook.",
  category: "location",
  composedOf: ["Combobox", "Field"],
  behaviors: [],
  hubs: [],
});
