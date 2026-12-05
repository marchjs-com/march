import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SlideToConfirm",
  status: "experimental",
  category: "confirm",
  since: "0.4.0",
  summary: "Drag a thumb along a track to confirm: the label fades as it slides, it springs back below the threshold, then a haptic, a check and onConfirm (busy, error from its promise); RTL mirrored, a slider for the keyboard (arrows, Home / End, Enter at the end) and a one-step button for screen readers; reset.",
  composedOf: ["Button", "CheckMark", "Spinner"],
  behaviors: ["march/behaviors/drag", "march/behaviors/haptic", "motion engine"],
});
