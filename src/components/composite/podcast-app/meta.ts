import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PodcastApp",
  status: "experimental",
  since: "0.3.0",
  summary: "A whole podcast app over your feeds (RSS / Atom / Podcasting 2.0 through march/av/podcast): a library of shows with new-episode counts, a show page with sort, filter and search over episodes marked new / played / in progress, an episode page with safe show notes whose timestamps seek, chapters with images, the transcript, people, support links and highlights, an up-next queue and a mini player; resume positions, played marks and the speed of each show remembered; a download slot per episode.",
  category: "composite",
  composedOf: ["AudioPlayer", "Playlist", "PlayButton", "TranscriptView", "Picture", "Button", "IconButton", "Chip", "Badge", "ListRow", "Avatar", "Tabs", "SearchBox", "Segmented", "TextInput", "Progress", "Spinner", "Empty"],
  behaviors: ["march/av/podcast (feeds, chapters, transcripts)", "march/av/playback (resumePosition, lazy)", "safe content (parseHtml, markdownNodes)", "persisted (played, speeds)", "motion engine (play)"],
  hubs: [],
});
