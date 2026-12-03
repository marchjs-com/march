// Cheap format sniffing: a look at the first lines (and the file name when the text says nothing).
import type { CaptionFormat } from "./model.ts";

const EXT: Record<string, CaptionFormat> = {
  srt: "srt", vtt: "vtt", webvtt: "vtt", lrc: "lrc", ass: "ass", ssa: "ssa", ttml: "ttml", dfxp: "dfxp", xml: "ttml",
  sbv: "sbv", smi: "sami", sami: "sami", sub: "microdvd", scc: "scc", json: "json",
};

function sniffJson(s: string): CaptionFormat | null {
  try {
    const j = JSON.parse(s) as unknown;
    if (Array.isArray(j)) {
      const f = j[0] as Record<string, unknown> | undefined;
      return f && typeof f === "object" && ("ts" in f || "l" in f || "time" in f) ? "lyrics-json" : null;
    }
    if (!j || typeof j !== "object") return null;
    const o = j as Record<string, unknown>, ly = o["lyrics"] as Record<string, unknown> | undefined;
    if (Array.isArray(o["segments"]) || Array.isArray(o["transcription"])) return "whisper";
    if (Array.isArray(o["lines"]) || "syncType" in o || (ly && typeof ly === "object" && (Array.isArray(ly["lines"]) || Array.isArray(ly)))) return "lyrics-json";
    if (Array.isArray(o["cues"])) return "json";
  } catch { /* not JSON */ }
  return null;
}

/**
 * Guess a caption file's format from its text (WEBVTT header, SRT arrows, LRC [mm:ss.xx], [Script Info], <tt, <SAMI,
 * {n}{n}, Scenarist_SCC, SBV, Whisper / lyrics JSON), else from the file name's extension. null when unknown.
 * @tr Bir altyazı dosyasının biçimini metninden (yoksa dosya adından) tahmin eder; bilinmiyorsa null.
 */
export function detectFormat(text: string, filename?: string): CaptionFormat | null {
  const s = text.replace(/^\ufeff/, "").trimStart(), head = s.slice(0, 4000);
  const ext = EXT[/\.([a-z0-9]+)(?:[?#].*)?$/i.exec(filename ?? "")?.[1]?.toLowerCase() ?? ""] ?? null;
  if (/^WEBVTT(?:[ \t\n]|$)/.test(s)) return "vtt";
  const j = /^[[{]/.test(s) ? sniffJson(s) : null;
  if (j) return j;
  if (/^\[Script Info\]/im.test(head)) return /^\[V4 Styles\]/im.test(s) || /^ScriptType:\s*v4\.00\s*$/im.test(head) ? "ssa" : "ass";
  if (/^Scenarist_SCC/.test(s)) return "scc";
  if (/<SAMI[\s>]/i.test(head)) return "sami";
  if (/<tt[\s>:]|<tt:tt[\s>]/.test(head)) return /ttaf1/.test(head) || ext === "dfxp" ? "dfxp" : "ttml";
  if (/^\{\d+\}\{\d*\}/m.test(head)) return "microdvd";
  if (/^\d+:\d\d:\d\d\.\d{3},\d+:\d\d:\d\d\.\d{3}\s*$/m.test(head)) return "sbv";
  if (/^(?:\d+:)?\d+:\d\d[,.]\d+\s*-->\s*(?:\d+:)?\d+:\d\d[,.]\d+/m.test(head)) return ext === "vtt" ? "vtt" : "srt";
  if (/^\s*\[\d+:\d\d(?:[.:]\d+)?\]|^\[(?:ti|ar|al|by|au|offset|length|re|ve):/im.test(head)) return "lrc";
  return ext;
}
