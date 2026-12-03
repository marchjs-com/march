import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "EffectChain",
  status: "experimental",
  since: "0.3.0",
  summary: "An ordered rack of audio effects (march/afx) or video filters (march/vfx): drag or arrow rows to reorder, bypass, dry / wet, an EffectPanel under the open row, an add menu grouped by family, presets (built-in, saved on the device, copied as JSON), A / B compare and gain-reduction meters. The value is the chain itself: plain JSON for effectChain() or videoFx().",
  category: "studio",
  composedOf: ["EffectPanel", "RowTools", "Toggle", "Slider", "Segmented", "Menu", "Button", "CopyButton"],
  behaviors: ["row reorder (RowTools drag)", "motion engine (play, onFrame meters)", "whenVisible (meters stop off screen)", "localStorage (saved presets)"],
  hubs: [],
});
