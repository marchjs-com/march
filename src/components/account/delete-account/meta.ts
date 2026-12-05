import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DeleteAccount",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "The danger zone of an account page: what will be deleted, what stays by law, an optional reason and feedback, \"download your data first\", type-to-confirm (the e-mail or a word) and a danger button with a confirm dialog; then the grace period (\"deleted on 4 Jan\", days left) with Cancel deletion. UI only: every action is a hook.",
  composedOf: ["Button", "TextInput", "Textarea", "Field", "ChoicePicker", "Progress", "Alert", "LiveStatus", "Dialog"],
  behaviors: ["motion engine", "injected clock (now)", "confirm dialog loaded on first use"],
});
