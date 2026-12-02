// Formatters for the code files TypeScript does not format: CSS (one declaration per line, two-space indent, nested
// at-rules indented, comments and strings kept as written) and JSON (two-space indent). Each answers the edits the
// editor applies as one undo step: one edit for the whole text, none when it is already formatted.
import type { CodeEdit } from "../source-editor/types.ts";

/** CSS: every rule on its own block, every declaration on its own line, nested blocks indented by two spaces. */
export function formatCss(src: string): string {
  let out = "", depth = 0, line = "", i = 0;
  const pad = (): string => "  ".repeat(depth);
  const flush = (): void => { const t = line.trim(); if (t) out += pad() + t + "\n"; line = ""; };
  /** "prop  :value" → "prop: value;" (the last declaration of a block gets its semicolon too) */
  const decl = (): void => {
    const t = line.trim();
    if (t && !(t.startsWith("/*") && t.endsWith("*/"))) line = t.replace(/^([\w-]+)\s*:\s*/, "$1: ").replace(/;?$/, ";");
    flush();
  };
  while (i < src.length) {
    const c = src[i]!;
    // comments and strings go through as they are
    if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2), end = e < 0 ? src.length : e + 2; line += src.slice(i, end); i = end; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1; line += src.slice(i, j + 1); i = j + 1; continue; }
    // a block opens: its selector (or at-rule) on its own line, the contents one level in
    if (c === "{") { line = line.trim().replace(/\s+/g, " ") + " {"; flush(); depth++; i++; continue; }
    if (c === "}") { decl(); depth = Math.max(0, depth - 1); out += pad() + "}\n"; if (depth === 0) out += "\n"; i++; continue; }
    // a declaration (or an at-rule like @import) ends: one per line, "prop: value;" with one space after the colon
    if (c === ";") { decl(); i++; continue; }
    if (c === "\n" || c === "\r") { if (line.trim().startsWith("/*") && line.trim().endsWith("*/")) flush(); else line += " "; i++; continue; }
    line += c; i++;
  }
  flush();
  return out.replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

/** JSON: two-space indent (unchanged when the text does not parse: the editor shows the problem instead). */
export function formatJson(src: string): string | null {
  try { return JSON.stringify(JSON.parse(src), null, 2) + "\n"; } catch { return null; }
}

/** The formatter for a path (null: none here; script files use TypeScript's). */
export function formatterFor(path: string): ((value: string) => CodeEdit[]) | null {
  const f = /\.css$/i.test(path) ? formatCss : /\.json$/i.test(path) ? formatJson : null;
  if (!f) return null;
  return (value: string): CodeEdit[] => { const text = f(value); return text == null || text === value ? [] : [{ from: 0, to: value.length, text }]; };
}

/** The text after edits (each [from, to) → text, offsets in the text before any edit) and where a caret moves. */
export function applyEdits(value: string, edits: readonly { from: number; to: number; text: string }[], caret: number): { value: string; caret: number } {
  const list = [...edits].sort((a, b) => b.from - a.from);
  let out = value, c = caret;
  for (const ed of list) {
    out = out.slice(0, ed.from) + ed.text + out.slice(ed.to);
    if (ed.to <= c) c += ed.text.length - (ed.to - ed.from);
    else if (ed.from < c) c = ed.from + ed.text.length;
  }
  return { value: out, caret: c };
}
