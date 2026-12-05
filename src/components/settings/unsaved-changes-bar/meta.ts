import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "UnsavedChangesBar",
  status: "experimental",
  category: "settings",
  since: "0.4.0",
  summary: "The sticky \"You have 3 unsaved changes\" bar with Discard and Save (async: busy, error, saved): slides up with the first change, registers with the dirty-state manager while dirty (tab close and router leave warnings), shakes when a leave is refused, Ctrl / ⌘ + S saves.",
  composedOf: ["Button"],
  behaviors: ["motion engine", "march/managers/dirty", "march/managers/hotkey"],
});
