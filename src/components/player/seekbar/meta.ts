import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Seekbar",
  status: "experimental",
  since: "0.3.0",
  summary: "The timeline of a player: played and buffered fill, chapter segments with gaps, highlighted ranges, marks and avatar comments, the A-B loop, a most-played heat line, a waveform slot, and a hover bubble with the time, the chapter and a video thumbnail. Drag scrubs; full keyboard; RTL mirrored.",
  category: "player",
  composedOf: ["TimeDisplay", "Avatar"],
  behaviors: ["drag (track, arrowStep)", "motion engine (play)"],
  hubs: [],
});
