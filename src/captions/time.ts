// Caption time stamps: read every common form, write each format's form. Seconds are floats.

/** How `formatTime` writes a time. @tr `formatTime`'ın bir zamanı yazış biçimi. */
export type TimeStyle = "srt" | "vtt" | "lrc" | "ass" | "sbv" | "clock";

const UNITS: Record<string, number> = { h: 3600, m: 60, s: 1, ms: 0.001 };

/**
 * Read a time stamp into seconds: "01:02:03,456", "01:02:03.456", "02:03.45", "1:02:03.45", "83.5", "1.5s", "250ms",
 * "1h2m3.5s", "00:01:02:12" (SMPTE frames at `fps`), "12f". NaN when it is not a time.
 * @tr Bir zaman damgasını saniyeye çevirir (bütün yaygın biçimler); zaman değilse NaN.
 */
export function parseTime(s: string | number, fps = 30): number {
  if (typeof s === "number") return s;
  const v = s.trim();
  let m = /^(-)?(?:(\d+):)?(\d+):(\d+)(?:[.,](\d+))?$/.exec(v);
  if (m) {
    const frac = m[5] ? Number(`0.${m[5]}`) : 0;
    const t = Number(m[2] ?? 0) * 3600 + Number(m[3]) * 60 + Number(m[4]) + frac;
    return m[1] ? -t : t;
  }
  m = /^(\d+):(\d+):(\d+)[:;](\d+)$/.exec(v); // SMPTE hh:mm:ss:ff
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / fps;
  m = /^(-?\d+(?:\.\d+)?)(f|t)?$/.exec(v);
  if (m) return m[2] === "f" ? Number(m[1]) / fps : m[2] === "t" ? Number(m[1]) / 1e7 : Number(m[1]);
  if (/^(\d+(\.\d+)?(h|ms|m|s))+$/.test(v)) {
    let t = 0;
    for (const [, n, u] of v.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) t += Number(n) * UNITS[u!]!;
    return t;
  }
  return NaN;
}

const pad = (n: number, w = 2): string => String(n).padStart(w, "0");

/**
 * Write seconds as a time stamp: srt "00:01:02,500", vtt "00:01:02.500", lrc "01:02.50", ass "0:01:02.50",
 * sbv "0:01:02.500", clock "1:02" / "1:01:02" (for people).
 * @tr Saniyeyi zaman damgası olarak yazar (biçime göre).
 */
export function formatTime(sec: number, style: TimeStyle = "vtt"): string {
  const cs = style === "lrc" || style === "ass", unit = cs ? 100 : 1000;
  const all = Math.round(Math.max(0, sec || 0) * (style === "clock" ? 1 : unit));
  if (style === "clock") {
    const h = Math.floor(all / 3600), m = Math.floor(all / 60) % 60, s = all % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }
  const f = all % unit, ts = Math.floor(all / unit), h = Math.floor(ts / 3600), m = Math.floor(ts / 60) % 60, s = ts % 60;
  if (style === "lrc") return `${pad(Math.floor(ts / 60))}:${pad(s)}.${pad(f)}`;
  if (style === "ass") return `${h}:${pad(m)}:${pad(s)}.${pad(f)}`;
  if (style === "sbv") return `${h}:${pad(m)}:${pad(s)}.${pad(f, 3)}`;
  return `${pad(h)}:${pad(m)}:${pad(s)}${style === "srt" ? "," : "."}${pad(f, 3)}`;
}
