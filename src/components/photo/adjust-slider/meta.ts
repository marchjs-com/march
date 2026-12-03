import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AdjustSlider",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Photo adjustment slider: fill from the neutral point, painted tracks (temperature, tint, hue, saturation, light, own stops), signed live value, reset by double-click / Delete / button, onChange on every move and onCommit when the move ends.",
  composedOf: ["Slider", "IconButton"],
  behaviors: ["motion play", "still"],
  hubs: [],
});
