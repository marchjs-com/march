import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CaptionOverlay",
  status: "experimental",
  since: "0.3.0",
  summary: "Captions over a video or anywhere: several language tracks with dual captions, WebVTT / ASS positions, SDH speaker chips and sound cues, word buttons with a gloss popover or inline glosses from a dictionary hook, pronunciation (system voice by default, spoken word highlighted), smart position off burned-in text, live captions (partial and final), and the viewer's saved look (march/captions/style, edited by CaptionSettings) as --m-cap-* variables.",
  category: "player",
  composedOf: ["SpeakerLabel", "Popover", "IconButton"],
  behaviors: ["motion engine (play)", "managers/storage (persisted, via march/captions/style)", "speechSynthesis (march/captions/learn)", "march/net (live, track files)"],
  hubs: [],
});
