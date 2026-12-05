import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SignUpForm",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "The create-an-account screen (UI only, every action a hook): name, e-mail, a new password with a strength meter and a rules checklist that ticks while typing (own rules too), optional confirm, the terms consent with its links, provider buttons; busy while the hook runs, its error in an Alert.",
  composedOf: ["Card", "Alert", "Divider", "Button", "TextInput", "EmailInput", "PasswordInput", "Checkbox", "Progress", "CheckMark"],
  behaviors: ["motion engine"],
});
