import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SpeedControl",
  status: "experimental",
  since: "0.3.0",
  summary: "Playback speed 0.25×–4×: presets (ChoicePicker), fine −/+ and slider steps, preserve pitch and smart speed toggles; inline or a compact \"1.25×\" button with a popover; keys < >; drives a MediaPlayer.",
  category: "player",
  composedOf: ["Button", "IconButton", "ChoicePicker", "Slider", "Toggle", "Popover"],
  behaviors: ["positioning", "motion engine"],
  hubs: [],
});
