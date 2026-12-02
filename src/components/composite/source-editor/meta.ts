import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SourceEditor",
  status: "experimental",
  since: "0.3.0",
  summary: "The full code editor engine as a component: syntax trees, folding, completion, value editors, find and replace, minimap, multi-cursor, Vim / Emacs keys and a language server client; themed by March, loaded as its own chunk when it comes into view.",
  category: "composite",
  composedOf: ["EditorFrame", "Skeleton", "StatusDot", "Button", "Chip", "Dropdown", "Kbd", "CopyButton"],
  behaviors: ["lazy (engine chunk on first view)", "code engine (src/vendor/code-engine)", "in-page language server (CodeEditor callbacks)"],
  hubs: [],
});
