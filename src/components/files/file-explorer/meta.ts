import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FileExplorer",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "Folders and files as tiles or rows: a breadcrumb path back up, folders first and sorted in the page's language, click / Ctrl / Shift selection, arrow keys over the measured grid, Enter opens, F2 or a slow second click renames in place, drag (one or a selection) onto a folder or a crumb to move, files dropped from the system land in the open folder; items pop in and glide on the motion engine. The data stays the app's: every change is a hook.",
  composedOf: ["Breadcrumbs", "Segmented", "InlineEdit", "Picture", "Empty"],
  behaviors: ["march/behaviors/drag (draggable + dragGhost)", "march/behaviors/dropzone", "march/behaviors/list-nav (moveCursor)", "motion engine (animateList)"],
});
