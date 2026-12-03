import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimedComments",
  status: "experimental",
  since: "0.3.0",
  summary: "Comments pinned to moments of a track above its waveform: avatars at their times, a bubble on hover or focus, the comment at the current time pops up while playing, a press seeks, close ones gather with a count, arrow keys between pins, add one at the current moment.",
  category: "player",
  composedOf: ["Seekbar", "Avatar", "IconButton", "Badge", "TextInput", "Button"],
  behaviors: ["motion engine", "roving focus"],
  hubs: [],
});
