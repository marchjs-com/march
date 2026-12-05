import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SpiritLevel",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "A bubble level: a round bullseye for a phone lying flat or a tube for one on its edge; the glassy bubble runs to the high side and glides there, snaps to the centre within the tolerance, takes the accent, glows once and buzzes; angles from the device's motion sensors (a readable fallback where the page or browser does not allow them), from a stand-in you tilt with the pointer or the arrow keys, or from your own values.",
  composedOf: ["Button"],
  behaviors: ["march/capture deviceTilt", "march/behaviors/drag (pointerDrag)", "march/behaviors/haptic", "motion engine (play, onFrame)"],
});
