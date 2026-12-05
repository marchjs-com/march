import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ForgotPasswordForm",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Forgot password in two steps (UI only, every action a hook): the e-mail, then \"check your inbox\" with the address, resend with a cooldown countdown (injectable clock), another address and the way back to sign in; busy while the hook runs, its error in an Alert.",
  composedOf: ["Card", "Alert", "Button", "EmailInput"],
  behaviors: ["motion engine"],
});
