import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DiffViewer",
  status: "experimental",
  since: "0.4.0",
  summary: "What changed between two texts or two JSON values, side by side or in one column: march/diff's line diff with word or character highlights inside changed lines, syntax colours, folded unchanged runs, a change navigator (n / p), a mini-map, ignore whitespace / case, line wrap, and a review mode that accepts or rejects each change and hands back the text. Big inputs are compared in slices; rows glide and unfold on the motion engine.",
  category: "office",
  composedOf: ["Segmented", "Toggle", "Button", "IconButton", "Spinner"],
  behaviors: ["motion engine (play: FLIP rows, unfold, pulse, settle)", "march/diff (Myers, words, hunks, fold)", "ui/highlight (syntax colours)", "announcer (change position)"],
  hubs: [],
});
