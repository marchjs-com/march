import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ConsentEmbed",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "Any third-party frame (map, post, form, deck, sandbox) that loads nothing from the other site until a click: a placeholder card with the provider and a notice, optional remembered choice in the consent manager, sandboxed frame, link when the page's CSP refuses it.",
  composedOf: ["Button", "Checkbox", "Spinner", "Picture"],
  behaviors: ["consent", "sandboxed frame", "CSP fallback"],
});
