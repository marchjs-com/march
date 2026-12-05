import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AgeGate",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "An age check before content: date of birth in three locale-ordered fields, a DatePicker or a yes / no question; minAge, the age computed with an injected clock (leap-day safe), the pass remembered through the storage manager, a blocked state with an exit hook; the date of birth is never stored unless asked.",
  composedOf: ["Button", "TextInput", "Field", "DatePicker", "LiveStatus"],
  behaviors: ["motion engine", "storage manager", "injected clock (now)"],
});
