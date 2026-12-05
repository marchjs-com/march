// What kind a file is, from its name and type, and the glyph that shows it: one answer for FileExplorer, FilePreview,
// ZipViewer and DropZone (a .tsx file is "code" with the language "tsx" everywhere, a .zip an archive).
//   fileKind({ name: "a.png" }) → "image"      kindIcon("archive") → the box glyph      codeLang("x.tsx") → "tsx"
import { defineIcon, type IconDef } from "../../icons/svg.ts";
import { folder } from "../../icons/glyphs/folder.ts";
import { image } from "../../icons/glyphs/image.ts";
import { film } from "../../icons/glyphs/film.ts";
import { music } from "../../icons/glyphs/music.ts";
import { fileText } from "../../icons/glyphs/fileText.ts";
import { code } from "../../icons/glyphs/code.ts";
import { braces } from "../../icons/glyphs/braces.ts";
import { packageBox } from "../../icons/glyphs/packageBox.ts";
import { columns } from "../../icons/glyphs/columns.ts";

/** The kinds a file can be. @tr Bir dosyanın olabileceği türler. */
export type FileKind = "folder" | "image" | "video" | "audio" | "text" | "code" | "json" | "csv" | "pdf" | "archive" | "font" | "other";

const EXT: Record<string, FileKind> = {};
const add = (kind: FileKind, list: string): void => { for (const e of list.split(" ")) EXT[e] = kind; };
add("image", "png jpg jpeg gif webp avif svg bmp ico");
add("video", "mp4 webm mov m4v ogv mkv");
add("audio", "mp3 wav ogg oga m4a aac flac opus weba");
add("text", "txt md markdown log rtf");
add("code", "js mjs cjs ts tsx jsx css scss html htm xml yml yaml toml ini sh py rb go rs java c h cpp cs php sql vue svelte");
add("json", "json jsonc webmanifest");
add("csv", "csv tsv");
add("pdf", "pdf");
add("archive", "zip jar apk epub docx xlsx pptx odt");
add("font", "woff woff2 ttf otf");

/** A file's extension, lower case and without the dot ("" when it has none). @tr Dosyanın uzantısı, küçük harfle ve noktasız (yoksa ""). */
export const extOf = (name: string): string => { const i = name.lastIndexOf("."); return i > 0 ? name.slice(i + 1).toLowerCase() : ""; };

/** What a file is, from its MIME type and name. @tr Bir dosyanın ne olduğu, MIME türünden ve adından. */
export function fileKind(f: { name: string; type?: string | undefined; folder?: boolean | undefined }): FileKind {
  if (f.folder) return "folder";
  const t = (f.type ?? "").toLowerCase(), byExt = EXT[extOf(f.name)];
  if (byExt && byExt !== "archive") return byExt;
  if (t.startsWith("image/")) return "image";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  if (t === "application/pdf") return "pdf";
  if (t.includes("json")) return "json";
  if (t === "text/csv") return "csv";
  if (t.includes("zip") || byExt === "archive") return "archive";
  if (t.startsWith("font/")) return "font";
  if (t.startsWith("text/")) return "text";
  return "other";
}

const pdf = defineIcon("file-pdf", ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z", "M14 3v5h5", "M8.5 15.5h1.5a1.5 1.5 0 0 0 0-3H8.5v5", "M14 12.5v5"]);
const font = defineIcon("file-font", ["M4 20 10 4h2l6 16", "M6.5 14h9", "M18 20h3"]);
const other = defineIcon("file", ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z", "M14 3v5h5"]);
const ICONS: Record<FileKind, IconDef> = { folder, image, video: film, audio: music, text: fileText, code, json: braces, csv: columns, pdf, archive: packageBox, font, other };

/** The glyph of a file kind. @tr Bir dosya türünün simgesi. */
export const kindIcon = (kind: FileKind): IconDef => ICONS[kind] ?? other;

const LANG: Record<string, string> = { js: "js", mjs: "js", cjs: "js", jsx: "jsx", ts: "ts", tsx: "tsx", css: "css", scss: "css", html: "html", htm: "html", xml: "html", svg: "html", vue: "html", svelte: "html", json: "json", jsonc: "json", webmanifest: "json", md: "md", markdown: "md", yml: "yaml", yaml: "yaml", sh: "sh", py: "py", sql: "sql" };
/** The CodeView language of a file name ("text" when it has none). @tr Bir dosya adının CodeView dili (yoksa "text"). */
export const codeLang = (name: string): string => LANG[extOf(name)] ?? "text";
