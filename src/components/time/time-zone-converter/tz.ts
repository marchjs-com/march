// Time zone arithmetic with Intl only (no time zone database of ours): the local wall time of an instant in a zone, the
// zone's UTC offset at that instant (so summer time is always right), local midnight, names and offsets for display.

export interface WallTime { y: number; m: number; d: number; hh: number; mm: number; ss: number }

const parts = new Map<string, Intl.DateTimeFormat>();
const partFmt = (zone: string): Intl.DateTimeFormat => {
  let f = parts.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    parts.set(zone, f);
  }
  return f;
};

/** The wall clock in `zone` at the instant `ms`. */
export function wallTime(zone: string, ms: number): WallTime {
  const o: Record<string, number> = {};
  for (const p of partFmt(zone).formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return { y: o["year"]!, m: o["month"]!, d: o["day"]!, hh: o["hour"]! % 24, mm: o["minute"]!, ss: o["second"]! };
}

/** Minutes the zone is ahead of UTC at the instant (Istanbul: 180, New York in summer: -240). */
export function zoneOffset(zone: string, ms: number): number {
  const w = wallTime(zone, ms);
  return Math.round((Date.UTC(w.y, w.m - 1, w.d, w.hh, w.mm, w.ss) - Math.floor(ms / 1000) * 1000) / 60000);
}

/** The instant of local midnight (00:00) of the day the instant falls on in `zone`. */
export function zoneMidnight(zone: string, ms: number): number {
  const w = wallTime(zone, ms), base = Date.UTC(w.y, w.m - 1, w.d);
  const guess = base - zoneOffset(zone, ms) * 60000;
  return base - zoneOffset(zone, guess) * 60000;
}

/** The local date of an instant in a zone as "YYYY-MM-DD" (to compare days between zones). */
export const zoneDate = (zone: string, ms: number): string => { const w = wallTime(zone, ms); return `${w.y}-${String(w.m).padStart(2, "0")}-${String(w.d).padStart(2, "0")}`; };

/** True when Intl knows the zone. */
export function isZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone) return false;
  try { partFmt(zone); return true; } catch { return false; }
}

const FALLBACK = ["UTC", "Europe/Istanbul", "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Moscow", "Asia/Dubai", "Asia/Kolkata", "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Sao_Paulo", "Africa/Cairo"];
/** Every zone Intl knows (Intl.supportedValuesOf("timeZone")), or a short list on an engine without it. */
export function allZones(): string[] {
  const s = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  try { return s ? s("timeZone") : FALLBACK; } catch { return FALLBACK; }
}

// old ids some engines still list (Intl keeps CLDR's canonical names): the city by today's name
const RENAMED: Record<string, string> = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh", Kiev: "Kyiv", Katmandu: "Kathmandu", Rangoon: "Yangon", Godthab: "Nuuk", Asmera: "Asmara" };
/** The city of a zone id: its last part with spaces ("America/Argentina/Buenos_Aires" → "Buenos Aires", "Asia/Calcutta" → "Kolkata"). */
export const cityOf = (zone: string): string => { const c = zone.split("/").pop() ?? zone; return RENAMED[c] ?? c.replace(/_/g, " "); };
/** The region of a zone id ("Europe", "America"…); "" for "UTC". */
export const regionOf = (zone: string): string => (zone.includes("/") ? zone.split("/")[0]! : "");

/** "UTC+3", "UTC−3:30", "UTC" (minus sign, not a hyphen). */
export function formatOffset(min: number): string {
  if (!min) return "UTC";
  const a = Math.abs(min), hh = Math.floor(a / 60), mm = a % 60;
  return `UTC${min < 0 ? "−" : "+"}${hh}${mm ? `:${String(mm).padStart(2, "0")}` : ""}`;
}

const longNames = new Map<string, string>();
/** The zone's own name in a locale ("Türkiye Saati", "Pacific Time"); "" when Intl has none (kept per locale). */
export function zoneLongName(zone: string, loc: string, ms: number): string {
  const k = `${loc}|${zone}`;
  let v = longNames.get(k);
  if (v == null) { v = readLongName(zone, loc, ms); longNames.set(k, v); }
  return v;
}
function readLongName(zone: string, loc: string, ms: number): string {
  try {
    const p = new Intl.DateTimeFormat(loc, { timeZone: zone, timeZoneName: "longGeneric" }).formatToParts(new Date(ms)).find((x) => x.type === "timeZoneName");
    return p && !/^GMT|^UTC/.test(p.value) ? p.value : "";
  } catch { return ""; }
}

/** Summer time: the offset now is above the zone's smaller offset of January and July. */
export function isDst(zone: string, ms: number): boolean {
  const y = new Date(ms).getUTCFullYear();
  const jan = zoneOffset(zone, Date.UTC(y, 0, 1)), jul = zoneOffset(zone, Date.UTC(y, 6, 1));
  return jan !== jul && zoneOffset(zone, ms) > Math.min(jan, jul);
}
