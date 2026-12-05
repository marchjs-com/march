import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SettingsPage",
  status: "experimental",
  category: "settings",
  since: "0.4.0",
  summary: "A searchable settings screen from data: sections in a side nav (tabs or a select when narrow) that follows the scroll, rows with a built-in control (toggle, choice, text, number, select) or your own, search across sections with the words marked, deep links that scroll to a setting and flash it, per-row reset to default and changed marks; bind:value holds all settings.",
  composedOf: ["SearchBox", "Tabs", "Select", "Toggle", "Segmented", "TextInput", "NumberInput", "FieldReset", "StatusDot", "Empty", "Button"],
  behaviors: ["scroll manager (scrollspy)", "motion engine", "core/equal.ts"],
});
