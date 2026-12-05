import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LoanCalculator",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "Loan cost sketch (UI only, no money moves, no advice): amount, yearly rate, term slider and equal-payment or equal-principal method give the monthly payment, the total repaid and the interest, figures that glide to new values, and a stacked bar chart of principal and interest per year.",
  composedOf: ["MoneyInput", "PercentInput", "Slider", "Segmented", "StatTile", "BarChart"],
  behaviors: ["motion/values tween (figures)"],
});
