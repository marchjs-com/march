import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CoursePlayer",
  status: "experimental",
  since: "0.4.0",
  summary: "The lesson player of an online course: VideoPlayer with a side column of Lessons (EpisodeList in lessons mode with completed ticks), Notes pinned to the moment you started typing (a press seeks there, kept locally, also marks on the Seekbar) and the Transcript (TranscriptView following the video); a lesson completes at 90 %, a course bar fills, the next lesson starts at the end.",
  category: "video",
  composedOf: ["VideoPlayer", "EpisodeList", "Segmented", "TranscriptView", "TextInput", "Button", "IconButton", "ListRow", "Progress", "SectionLabel"],
  behaviors: ["VideoPlayer gestures and keys", "managers/storage (notes)"],
  hubs: [],
});
