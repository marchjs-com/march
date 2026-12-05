import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UnitConverter",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "Unit converter: an amount and its unit, the result in another unit (UnitPicker on both sides, exact factors, temperatures by formula), the dimension as chips, a swap button that turns, a result that glides to its new value, and the amount in every unit of the dimension below.",
  composedOf: ["NumberInput", "UnitPicker", "IconButton", "ChoicePicker", "ListRow"],
  behaviors: ["motion/values tween (result)", "convert() of UnitPicker"],
});
