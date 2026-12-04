import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MentionInput",
  status: "experimental",
  since: "0.4.0",
  category: "entry",
  summary: "Textarea with @ / # (any) triggers: suggestions at the caret (static or async), tokens kept in a structured value, highlighted, removed whole.",
  composedOf: ["Textarea", "OptionList"],
  behaviors: ["list-nav", "dismiss", "motion engine"],
  hubs: [],
});
