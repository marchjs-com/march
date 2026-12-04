import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ActionApproval",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "The \"the assistant wants to do X\" card: title, tool, risk tone, why, a preview of what will change (list, line diff, JSON), editable parameters, Deny / Always allow / Approve, optional auto-deny countdown; folds into a receipt with Undo; takes an agent's approval request as it is.",
  composedOf: ["Card", "Badge", "IconTile", "JsonView", "Button", "Disclosure", "CheckMark", "Alert", "TextInput", "NumberInput", "Toggle"],
  behaviors: [],
  hubs: [],
});
