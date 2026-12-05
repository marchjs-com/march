import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ShortcutRecorder",
  status: "experimental",
  category: "entry",
  since: "0.4.0",
  summary: "A field that records a key combination: shown as Kbd keys (⌘⌥⇧ on a Mac, Ctrl+Alt+Shift elsewhere), Escape cancels, Backspace or the clear button clears, plain letters need a modifier, conflicts with registered hotkeys and commands are reported; the value is the managers' normalized combo.",
  composedOf: ["Kbd", "IconButton", "LiveStatus"],
  behaviors: ["march/managers/hotkey", "march/managers/command", "motion engine"],
});
