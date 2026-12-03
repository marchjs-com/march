import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PlayButton",
  status: "experimental",
  since: "0.3.0",
  summary: "Play / pause button of a player: the icon morphs between the triangle and the two bars on the motion engine, a ring turns while it waits for data; solid / soft / ghost / glass, four sizes, own icons and labels. Drives a MediaPlayer or works alone (bind:playing).",
  category: "player",
  composedOf: ["IconButton", "Spinner"],
  behaviors: ["motion engine (morphIcon, play)"],
  hubs: [],
});
