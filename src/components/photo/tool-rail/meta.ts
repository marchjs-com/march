import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ToolRail",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "Editor tool picker: a toolbar of pressed tools with roving focus, global shortcuts (not while typing), a pill that glides to the active tool, names shown, in tooltips or flying out on hover; vertical or horizontal, RTL mirrored.",
  composedOf: ["IconButton", "Tooltip", "Badge"],
  behaviors: ["roving", "slidingIndicator", "labelWithKey", "observeSize"],
  hubs: [],
});
