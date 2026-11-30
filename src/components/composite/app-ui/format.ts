// The formatters of march-app-ui's code editor for the files TypeScript does not format: CSS (one declaration per line,
// a rule per block, a blank line between rules), JSON (2 spaces; left as it is while it does not parse), HTML (one tag
// per line where the text allows it, nested tags indented) and Markdown (trailing spaces off, one blank line between
// blocks, list markers kept). Each gives the edits of CodeEditor's `format` (Shift+Alt+F, the foot line's button): one
// edit, the whole text, or none when it is formatted already. Pure text functions (no DOM).
import type { CodeEdit } from "../code-editor/index.ts";

const whole = (before: string, after: string): CodeEdit[] => (after === before ? [] : [{ from: 0, to: before.length, text: after }]);

/** CSS: every declaration on its own line, `{` on the selector's line, `}` alone, nested blocks (@media) indented. */
export function formatCss(src: string, tab = 2): string {
  const pad = (n: number): string => " ".repeat(n * tab);
  let out = "", depth = 0, buf = "", inStr: string | null = null, inComment = false;
  const flushDecl = (): void => { const d = buf.trim(); buf = ""; if (d) out += `${pad(depth)}${d.replace(/\s*:\s*/, ": ").replace(/\s+/g, " ")};\n`; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (inComment) { buf += c; if (c === "/" && src[i - 1] === "*") { out += `${pad(depth)}${buf.trim()}\n`; buf = ""; inComment = false; } continue; }
    if (inStr) { buf += c; if (c === inStr && src[i - 1] !== "\\") inStr = null; continue; }
    if (c === "/" && src[i + 1] === "*") { if (buf.trim()) flushDecl(); inComment = true; buf = c; continue; }
    if (c === '"' || c === "'") { inStr = c; buf += c; continue; }
    if (c === "{") { const sel = buf.trim().replace(/\s*,\s*/g, ", ").replace(/\s+/g, " "); buf = ""; out += `${pad(depth)}${sel} {\n`; depth++; continue; }
    if (c === ";") { flushDecl(); continue; }
    if (c === "}") { flushDecl(); depth = Math.max(0, depth - 1); out += `${pad(depth)}}\n`; if (depth === 0) out += "\n"; continue; }
    buf += c;
  }
  if (buf.trim()) out += `${buf.trim()}\n`;
  return out.replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "") + "\n";
}
/** JSON: 2 spaces (as JSON.stringify writes it); null while the text does not parse (left as it is). */
export function formatJson(src: string, tab = 2): string | null {
  try { return JSON.stringify(JSON.parse(src), null, tab) + "\n"; } catch { return null; }
}
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
/** HTML: tags on lines of their own, nested ones indented; <pre>, <script>, <style> and <textarea> kept as they are. */
export function formatHtml(src: string, tab = 2): string {
  const pad = (n: number): string => " ".repeat(n * tab);
  const parts = src.replace(/\r\n?/g, "\n").split(/(<!--[\s\S]*?-->|<(pre|script|style|textarea)\b[\s\S]*?<\/\2>|<[^>]+>)/i).filter((x, i) => i % 3 !== 2 && x !== undefined);
  let out = "", depth = 0;
  for (const raw of parts) {
    const p = raw.trim();
    if (!p) continue;
    if (/^<\//.test(p)) { depth = Math.max(0, depth - 1); out += `${pad(depth)}${p}\n`; continue; }
    if (/^<(pre|script|style|textarea)\b/i.test(p) || /^<!/.test(p)) { out += `${pad(depth)}${p}\n`; continue; }
    if (/^</.test(p)) {
      out += `${pad(depth)}${p}\n`;
      const name = /^<([\w-]+)/.exec(p)?.[1] ?? "";
      if (!/\/>$/.test(p) && !VOID.test(name)) depth++;
      continue;
    }
    out += `${pad(depth)}${p.replace(/\s+/g, " ")}\n`;
  }
  return out;
}
/** Markdown: no trailing spaces (a hard break's two spaces kept), at most one blank line, one at the end. */
export function formatMarkdown(src: string): string {
  return src.replace(/\r\n?/g, "\n").split("\n").map((l) => (/\S {2}$/.test(l) ? l.replace(/\s+$/, "  ") : l.replace(/\s+$/, ""))).join("\n").replace(/\n{3,}/g, "\n\n").replace(/\s*$/, "\n");
}
/** The formatter for a path (by its extension), as CodeEditor's `format`; null: none here (TypeScript's, or none). */
export function formatterFor(path: string, tab = 2): ((value: string) => CodeEdit[]) | null {
  const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? "";
  if (ext === "css") return (v) => whole(v, formatCss(v, tab));
  if (ext === "json") return (v) => { const f = formatJson(v, tab); return f === null ? [] : whole(v, f); };
  if (ext === "html" || ext === "htm" || ext === "svg") return (v) => whole(v, formatHtml(v, tab));
  if (ext === "md" || ext === "markdown") return (v) => whole(v, formatMarkdown(v));
  return null;
}
