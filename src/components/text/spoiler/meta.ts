import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Spoiler",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "Text or a block hidden until the reader asks: blurred, a solid bar or grainy noise; click, Enter or Space reveals it with a short unblur, out of reach for screen readers until then; bind:revealed, hide again.",
  composedOf: [],
  behaviors: ["motion engine", "inert while hidden"],
});
