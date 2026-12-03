import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Playlist",
  status: "experimental",
  since: "0.3.0",
  summary: "The queue of a music or podcast player: cover, title, artist and length per row; equalizer bars and a progress line with A-B markers on the playing row; drag, Alt+arrows or swipe to reorder and remove (with Undo); shuffle, repeat off / all / one, A-B loop, spaced repeat, sleep timer, crossfade and gapless in the header; Up next and Played sections; virtualized when long. Over a Queue (march/av) or a plain list.",
  category: "player",
  composedOf: ["ListRow", "Avatar", "RowTools", "IconButton", "Badge", "Menu", "Empty", "Disclosure", "SectionLabel", "VirtualList", "Toast"],
  behaviors: ["drag (pointerDrag)", "swipe", "roving focus (roving)", "announcer", "motion engine (play, flip)"],
  hubs: [],
});
