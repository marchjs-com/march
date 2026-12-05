import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MagicLinkWait",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "The \"we sent a link to …\" waiting screen of a password-less sign-in (UI only, every action a hook): a drawn envelope that floats on the motion engine, open-your-mail-app buttons from data, resend with a cooldown (injectable clock), use a password instead, an optional check() hook polled every few seconds that turns into a success state.",
  composedOf: ["Card", "Alert", "Button", "CheckMark", "Spinner"],
  behaviors: ["motion engine"],
});
