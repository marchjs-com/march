import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UnitPicker",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "Pick a unit of measure (length, mass, temperature, volume, speed, area, data) by symbol or name, metric and imperial with the locale's own first, each row converted to the other system and an amount converted on the button; CurrencyPicker picks a currency the same way (Intl names and symbols, recent picks on top).",
  composedOf: ["Button", "Popover", "SearchBox", "OptionList", "Segmented"],
  behaviors: ["motion engine (play)", "persisted (recent currencies)", "rank (search)"],
  hubs: [],
});
