import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "VideoPlayer",
  status: "experimental",
  since: "0.3.0",
  summary: "A video with the March controls: a chrome that fades away while it plays, Seekbar with chapters, ranges, marks and sprite thumbnails, captions (CaptionOverlay, language menu, caption style), quality and loop settings, picture-in-picture and full screen on the root; double tap ±10 s with a ripple, swipe to scrub, hold for 2×, the player keys; every region a slot and the handle in context (usePlayer).",
  category: "player",
  composedOf: ["PlayButton", "Seekbar", "TimeDisplay", "VolumeControl", "SpeedControl", "CaptionOverlay", "CaptionSettings", "IconButton", "Menu", "Spinner", "Button"],
  behaviors: ["swipe (swipeable: tap, hold, scrub)", "dismiss", "motion engine (play)", "av/playback (mediaKeys, mediaSession, resumePosition)", "managers/hotkey"],
  hubs: [],
});
