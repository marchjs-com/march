import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SmartLock",
  status: "experimental",
  category: "home",
  since: "0.4.0",
  summary: "A door lock: locked, a big padlock and a hold-to-unlock button (HoldButton) so a pocket press does not open it; unlocked, the shackle springs open, Lock closes it and auto-lock counts down; lock and unlock are promise hooks with busy and jammed states; battery and the last event below.",
  composedOf: ["HoldButton", "Button", "Badge"],
  behaviors: ["ui/clock secondBeat (auto-lock)", "motion engine (play)"],
});
