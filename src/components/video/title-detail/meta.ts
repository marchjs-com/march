import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TitleDetail",
  status: "experimental",
  since: "0.4.0",
  summary: "The detail dialog of a streaming title that grows out of its card and shrinks back into it (container transform): a cover or muted trailer header with Play / My List / Like, match, year, AgeBadge, length, synopsis, a cast / genres / moods column, then episodes, more like this, cast and about.",
  category: "video",
  composedOf: ["Dialog", "Picture", "Overlay", "Button", "IconButton", "LikeButton", "AgeBadge", "EpisodeList", "TitleCard", "Avatar", "Chip"],
  behaviors: ["focus trap", "motion engine"],
  hubs: [],
});
