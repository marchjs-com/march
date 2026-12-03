// Clock text for media (light: no player, no manager) — formatTime, parseTime, moment links. Re-exported by march/av.
import { formatDuration } from "../ui/format.ts";

/** Options of formatTime(). @tr formatTime() seçenekleri. */
export interface TimeFormat {
  /** Write it as time left: "-2:41". @tr Kalan süre olarak yaz. */
  remaining?: boolean | undefined;
  /** Always show hours ("0:01:23"); by default only from one hour on. @tr Saati hep göster. */
  hours?: boolean | undefined;
}
/**
 * Seconds as a clock: `formatTime(83)` → "1:23", `formatTime(3723)` → "1:02:03", `{ remaining: true }` → "-1:23".
 * Not a number → "0:00".
 * @tr Saniyeyi saat gibi yaz.
 */
export function formatTime(sec: number, o: TimeFormat = {}): string {
  const s = Number.isFinite(sec) ? Math.max(0, Math.floor(Math.abs(sec))) : 0;
  const h = Math.floor(s / 3600), rest = s - h * 3600;
  const body = h || o.hours ? `${h}:${formatDuration(rest * 1000, { pad: true })}` : formatDuration(rest * 1000);
  return (o.remaining ? "-" : "") + body;
}

/** Read a clock string: "1:23" → 83, "1:02:03" → 3723, "83" / "83.5" / "1m23s" → seconds; NaN when unreadable. @tr Saat metnini saniyeye çevir. */
export function parseTime(text: string): number {
  const s = String(text ?? "").trim();
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const hms = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(s);
  if (hms && s) return (+(hms[1] ?? 0)) * 3600 + (+(hms[2] ?? 0)) * 60 + (+(hms[3] ?? 0));
  const p = s.split(":");
  if (p.length < 2 || p.length > 3 || p.some((x) => !/^\d+(\.\d+)?$/.test(x))) return NaN;
  return p.reduce((acc, x) => acc * 60 + parseFloat(x), 0);
}

/**
 * The moment a shared link points at: "#t=1:23", "?t=83", "#t=1m23s" or a full URL with one → seconds; null when none.
 * @tr Paylaşılan bağlantının gösterdiği an (saniye) ya da null.
 */
export function parseMoment(url: string): number | null {
  const m = /[#?&]t=([^&#]+)/.exec(String(url ?? ""));
  if (!m) return null;
  const v = parseTime(decodeURIComponent(m[1] as string).split(",")[0] as string);
  return Number.isFinite(v) ? v : null;
}

/** `url` with a moment: `momentUrl("/ep/4", 83)` → "/ep/4#t=1:23" (an old #t= is replaced). @tr Ana işaretli bağlantı. */
export function momentUrl(url: string, sec: number): string {
  const base = String(url ?? "").replace(/#t=[^&#]*$/, "").replace(/#$/, "");
  return `${base}${base.includes("#") ? "&" : "#"}t=${formatTime(sec)}`;
}

