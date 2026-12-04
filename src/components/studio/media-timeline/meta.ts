import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "MediaTimeline",
  status: "experimental",
  since: "0.3.0",
  summary: "Multi-track editing timeline on march/studio: track headers, clips per kind (waveforms, filmstrips, text), select / blade / roll / slip / slide / hand tools, magnetic snapping with a guide, markers and chapters, a playhead that follows the transport, virtualized lanes, keyboard editing with a live region.",
  category: "studio",
  composedOf: ["TimeRuler", "Toolbar", "Segmented", "IconButton", "Waveform", "Picture", "Popover", "TextInput"],
  behaviors: ["drag (pointerDrag)", "motion engine (play, onFrame write phase)", "observe size"],
  hubs: [],
});
