import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PromptEditor",
  status: "experimental",
  category: "app",
  since: "0.4.0",
  summary: "Prompt template editor on a run() hook: system and user sections whose {{variable}} placeholders become chips, a variables panel typed by each default, saved templates (pick, save, rename), a character and token count, and side-by-side output columns streamed per variant with Stop, Copy and a word diff.",
  composedOf: ["Textarea", "TextInput", "NumberInput", "Toggle", "Button", "IconButton", "Chip", "CopyButton", "SectionLabel", "Spinner", "LiveStatus"],
  behaviors: ["motion engine (play)", "stick to bottom", "AbortSignal (Stop, Escape)", "labelWithKey (Ctrl+Enter runs)"],
  hubs: [],
});
