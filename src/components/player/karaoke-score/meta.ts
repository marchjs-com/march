import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "KaraokeScore",
  status: "experimental",
  since: "0.3.0",
  summary: "Sing-along scoring: a pitch lane scrolls the melody's notes past a playhead while your voice is traced live on a canvas (motion engine); hits glow, misses dim. Rolling score, streak flame, a rating per lyric line, LyricsView underneath, a summary card. Voice from any PitchSource (march/audio's audioSource(\"mic\") via a start button, demoSinger, your own); YIN pitch detection from march/av/pitch, replaceable. Reduced motion: a static page of bars per line.",
  category: "player",
  composedOf: ["CountRoll", "LyricsView", "Button", "Card"],
  behaviors: ["motion engine (canvas2d, animate, play, mutate / measure)", "pitch detection (march/av/pitch)"],
  hubs: [],
});
