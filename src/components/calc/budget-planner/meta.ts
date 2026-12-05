import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BudgetPlanner",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "Monthly budget (UI only: it adds up what people type): income and rows of spending edited in place, a donut of shares with what is left as its own slice, a spent bar that warns near the end and turns red past it, figures that glide to their new values.",
  composedOf: ["MoneyInput", "TextInput", "IconButton", "Button", "PieChart", "Progress", "StatTile"],
  behaviors: ["motion/values tween (figures)", "motion engine (play)"],
});
