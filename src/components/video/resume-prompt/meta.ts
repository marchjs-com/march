import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ResumePrompt",
  status: "experimental",
  since: "0.4.0",
  summary: "The \"Resume from 12:34\" / \"Start over\" choice before playback: a glass panel over the poster with the title, a watched bar and the two choices; focus on Resume; rises in on the motion engine.",
  category: "video",
  composedOf: ["Picture", "Progress", "Button"],
  behaviors: ["motion engine"],
  hubs: [],
});
