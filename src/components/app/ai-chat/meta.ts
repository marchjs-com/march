import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AiChat",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "AI assistant conversation on a respond() hook: streaming Markdown with fading words and a soft caret, CodeView code blocks, citation chips with a sources row, tool-call cards, folded reasoning, copy / regenerate / edit / branch switcher, like / dislike, starter prompts, Send / Stop with AbortSignal.",
  composedOf: ["Textarea", "IconButton", "Button", "CopyButton", "Chip", "Disclosure", "JsonView", "CodeView", "Spinner", "CheckMark", "Empty", "Alert", "Avatar"],
  behaviors: ["motion engine", "For (keyed)", "stick to bottom", "safe Markdown"],
  hubs: [],
});
