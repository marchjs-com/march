import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BillSplitter",
  status: "experimental",
  category: "calc",
  since: "0.4.0",
  summary: "Split a shared bill (UI only: it divides a number): the bill, a tip, people with avatars and names, equally or by shares; parts that always add up to the cent and glide to their new values, an optional round-up with the extra shown.",
  composedOf: ["MoneyInput", "Segmented", "Avatar", "TextInput", "NumberInput", "IconButton", "Button", "Toggle"],
  behaviors: ["motion/values tween (parts)", "motion engine (play)"],
});
