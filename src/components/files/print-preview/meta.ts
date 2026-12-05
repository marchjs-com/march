import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PrintPreview",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "Your content on paper before it is printed: A4, A5, Letter or Legal sheets at their real size, portrait or landscape, four margin presets, cut into pages with your header and footer (page numbers) in the margins, zoomed to fit; Print prints exactly these sheets through an @page rule from a constructed stylesheet (no inline style, CSP safe); sheets slide in on the motion engine.",
  composedOf: ["Segmented", "Button"],
  behaviors: ["motion engine (play)"],
});
