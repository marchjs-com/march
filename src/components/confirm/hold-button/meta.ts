import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "HoldButton",
  status: "experimental",
  category: "confirm",
  since: "0.4.0",
  summary: "Press and hold to confirm: a fill sweeps across the button (or a ring fills around an icon button) while held and springs back when let go early, the label says \"Keep holding…\", then a haptic, a check and onConfirm (busy, error from its promise); Space / Enter hold from the keyboard; the progress shows under reduced motion too.",
  composedOf: ["Button", "IconButton", "CheckMark", "Spinner"],
  behaviors: ["motion engine (essential progress)", "march/behaviors/haptic"],
});
