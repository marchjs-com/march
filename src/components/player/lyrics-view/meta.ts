import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LyricsView",
  status: "experimental",
  since: "0.3.0",
  summary: "Synced lyrics: the sung line glides to the middle on an engine spring, karaoke fills each word (or syllable), four looks (stage, scroll, single, strip) and named, replaceable animations (fill, ball, glow, grow, blur, rise, 3D drum, typewriter, scramble, wave); duets, background vocals, translation and romanization lines, instrumental breaks, beat accent, back-to-now chip, roving focus, live region, RTL. Reads a MediaPlayer or a time accessor; lyrics as a CueTrack, URL or raw text.",
  category: "player",
  composedOf: ["FollowChip"],
  behaviors: ["roving focus", "motion engine (track spring, play, march/motion/text)"],
  hubs: [],
});
