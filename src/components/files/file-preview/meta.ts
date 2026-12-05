import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "FilePreview",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "A look inside any file: pictures, video and sound (Media), text and code with colours and line numbers (CodeView), JSON as a tree (JsonView), CSV / TSV as a table of the first rows, a .zip as its contents (ZipViewer, a lazy part), a font as type samples, a PDF as a card that opens it, anything else as its first bytes in hex; a head with the name, size, type and Download; your own previewers come first.",
  composedOf: ["Media", "CodeView", "JsonView", "Button", "Spinner", "Empty"],
  behaviors: ["lazy part: ZipViewer for archives"],
});
