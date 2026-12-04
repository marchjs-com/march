import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TerminalDemo",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "A terminal that types its own commands and prints their output (ANSI colours, [ok] tags): starts in view, loops, pause / replay, copies the commands; engine timing, the whole session as text for screen readers.",
  composedOf: ["IconButton", "CopyButton"],
  behaviors: ["motion engine (timing)", "visible", "Terminal colours and ANSI parser"],
});
