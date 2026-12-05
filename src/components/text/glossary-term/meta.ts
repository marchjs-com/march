import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "GlossaryTerm",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A word with its meaning in a tip on hover and keyboard focus; definitions given inline or from one app-wide glossary (setGlossary, aliases), optionally a link to the glossary page.",
  composedOf: ["Tooltip"],
  behaviors: ["tooltip", "app-wide glossary"],
});
