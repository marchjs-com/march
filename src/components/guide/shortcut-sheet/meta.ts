import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ShortcutSheet",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "The keyboard shortcut cheat sheet: \"?\" (or Ctrl+/, configurable, never while typing) opens a Dialog listing the shortcuts in groups from the HotkeyManager, the command registry or your own list, each with Kbd caps in the platform's notation (⌘ on a Mac); a search filters by action or key, the groups flow into the columns that fit; an inline look without a dialog.",
  composedOf: ["Dialog", "Kbd", "SearchBox", "Empty"],
  behaviors: ["march/managers/hotkey (opening keys, list)", "march/managers/command (loaded lazily)", "motion engine (groups stagger in)"],
});
