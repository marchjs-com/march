import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VerifyEmail",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Verify an e-mail with a one-time code (UI only, every action a hook): CodeInput boxes that paste and submit themselves when full, a wrong code shakes and clears them, resend with a cooldown (injectable clock), change e-mail, a CheckMark on success and then onVerified.",
  composedOf: ["Card", "Alert", "Button", "CodeInput", "CheckMark"],
  behaviors: ["motion engine"],
});
