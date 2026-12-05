import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CvBuilder",
  status: "experimental",
  category: "life",
  since: "0.4.0",
  summary: "Write a CV and see it as paper: an editor (you, summary, experience and education entries, skills and languages as tags) beside the CV in a classic, modern or compact template and an accent colour, on A4 or Letter sheets in PrintPreview for print and PDF; one side at a time on a narrow screen.",
  composedOf: ["PrintPreview", "TextInput", "Textarea", "TagInput", "Button", "IconButton", "Segmented", "Swatch", "Disclosure"],
  behaviors: ["motion engine (play)"],
});
