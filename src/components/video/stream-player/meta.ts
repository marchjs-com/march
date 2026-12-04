import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "StreamPlayer",
  status: "experimental",
  since: "0.4.0",
  summary: "The streaming-service player of a series or a film: VideoPlayer with a cinematic top bar (back, series, episode, age rating), Skip intro / recap, Up next in the credits while the picture shrinks aside, \"Are you still watching?\" after a run of autoplayed episodes, Resume from, a liquid buffering veil, episodes and audio / subtitles panels, quality and cast; the sound fades in at each start; every part, text and motion yours.",
  category: "video",
  composedOf: ["VideoPlayer", "SkipButton", "UpNext", "StillWatching", "ResumePrompt", "BufferingVeil", "EpisodeList", "TrackPanel", "QualityMenu", "CastButton", "AgeBadge", "IconButton", "LiveStatus"],
  behaviors: ["motion engine (volume fade on the motion clock, the parts' play())", "VideoPlayer gestures and keys (double tap ±10 s, J / K / L, arrows)"],
  hubs: [],
});
