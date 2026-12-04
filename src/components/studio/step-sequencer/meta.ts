import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StepSequencer",
  status: "experimental",
  since: "0.3.0",
  summary: "A drum machine: instrument rows (mute, solo, volume), 8–32 steps with velocity, chance and ratchets, patterns A–D with chaining, swing and tap tempo, presets (Four on the Floor, Halay, Çiftetelli, Aksak 9/8…); sample-accurate on march/studio/clock through your voice callback; bind:pattern JSON.",
  category: "studio",
  composedOf: ["IconButton", "Button", "Menu", "NumberInput", "Slider", "Segmented", "Knob"],
  behaviors: ["pointerDrag", "drag (track)", "list-nav (moveCursor)", "music clock (march/studio/clock)", "motion engine"],
  hubs: [],
});
