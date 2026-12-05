import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SignInForm",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "The sign-in screen (UI only, every action a hook): e-mail and password with the right autocomplete, remember me, forgot password, a Caps Lock warning, provider buttons from data, an e-mail link instead, the sign-up link; busy while the hook runs, its error in an Alert with the field focused.",
  composedOf: ["Card", "Alert", "Divider", "Button", "EmailInput", "PasswordInput", "Checkbox"],
  behaviors: ["motion engine"],
});
