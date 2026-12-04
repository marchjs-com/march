import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "EpisodeList",
  status: "experimental",
  since: "0.4.0",
  summary: "Seasons and episodes of a series (or the lessons of a course): a season picker, rows with a 16:9 thumbnail, number, title, run time, synopsis, a watched line and a completed tick; the playing item has an equalizer. Rows stagger in and a season switch slides on the motion engine.",
  category: "video",
  composedOf: ["ChoicePicker", "ListRow", "Picture", "Progress", "CheckMark"],
  behaviors: ["roving focus", "motion engine"],
  hubs: [],
});
