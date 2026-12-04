import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TheaterPlayer",
  status: "experimental",
  since: "0.4.0",
  summary: "The watch page of a video site: VideoPlayer beside a side column with the chapters (the one playing marked, a press seeks) and the queue with an Autoplay switch, timestamped comments under it whose avatars also sit on the Seekbar, a theater mode (button or T) that widens the player to the whole row, and UpNext counting down to the next video at the end.",
  category: "video",
  composedOf: ["VideoPlayer", "TimedComments", "UpNext", "IconButton", "ListRow", "Picture", "Toggle", "SectionLabel"],
  behaviors: ["VideoPlayer gestures and keys", "motion engine (UpNext, TimedComments)"],
  hubs: [],
});
