import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ZipViewer",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "What is inside a .zip without unpacking it: the central directory read in the browser, folders as a FileExplorer list (name, size, date, a path back up), a summary of files, unpacked size and how much the archive saves; opening a file inflates only that entry (DecompressionStream) into a FilePreview with its own download.",
  composedOf: ["FileExplorer", "FilePreview", "Button", "Spinner", "Empty"],
});
