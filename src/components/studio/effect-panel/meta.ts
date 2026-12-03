import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "EffectPanel",
  status: "experimental",
  since: "0.3.0",
  summary: "The controls of one audio effect or video filter, built from its definition: a slider per number with its unit, a ChoicePicker per choice, a Toggle per switch, a ColorInput per colour, two sliders per point. Double click resets a control with a glide; any param can get your own control or be hidden.",
  category: "studio",
  composedOf: ["Slider", "ChoicePicker", "Toggle", "ColorInput", "TextInput", "Button"],
  behaviors: ["motion engine (play, animateValue)", "march/afx and march/vfx definitions (one param shape)"],
  hubs: [],
});
