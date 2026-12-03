import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TranscriptView",
  status: "experimental",
  since: "0.3.0",
  summary: "The whole transcript of a recording: paragraphs by speaker with avatars, colored names and timestamps that seek, click a word to seek, the spoken word highlighted by a pill that glides word to word, follows the time with a back-to-now chip, search with match count and next / previous (Turkish-aware), copy and SRT / WebVTT / text / JSON export, virtualized when long, keyboard navigation; for learners inline word glosses from a dictionary hook and read-aloud with the spoken word marked.",
  category: "player",
  composedOf: ["SearchBox", "IconButton", "Button", "CopyButton", "Menu", "Avatar", "VirtualList", "FollowChip", "SpeakerLabel"],
  behaviors: ["motion engine (play, track via scrollFollower)", "march/captions (writeCaptions)", "march/net (src)"],
  hubs: [],
});
