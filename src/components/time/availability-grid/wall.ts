// Wall-clock times for the time components: a local "YYYY-MM-DDTHH:mm" (no zone) as minutes on one line, back again,
// and moving such a time from one IANA time zone to another (the zone offset is TimeZoneConverter's tz.ts: one Intl
// reading for the whole family). Shared by AvailabilityGrid and FreeSlotFinder.
import { splitDateTime, joinDateTime, utcDate, fromUtc, dateFormat, type IsoDate } from "../../../core/date.ts";
import { zoneOffset as offsetAt } from "../time-zone-converter/tz.ts";

/** A range of local times: "YYYY-MM-DDTHH:mm" start, exclusive end. */
export interface TimeRange { start: string; end: string }

/** "YYYY-MM-DDTHH:mm" (or "YYYY-MM-DD") → minutes since 1970-01-01 00:00 on the same wall clock. */
export const toWall = (s: string): number => { const { date, minutes } = splitDateTime(s); return utcDate(date).getTime() / 60000 + minutes; };
/** Minutes on the wall clock → "YYYY-MM-DDTHH:mm". */
export const fromWall = (n: number): string => { const day = Math.floor(n / 1440); return joinDateTime(fromUtc(new Date(day * 86400000)), n - day * 1440); };
/** The date of a wall minute. */
export const wallDate = (n: number): IsoDate => fromUtc(new Date(Math.floor(n / 1440) * 86400000));

/** The viewer's own time zone (IANA name), "UTC" when Intl does not say. */
export const localZone = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
/** Minutes a zone is ahead of UTC at a moment (`utcMin`: minutes since the epoch); the viewer's zone when not given. */
export function zoneOffset(zone: string | undefined, utcMin: number): number {
  if (!zone) return -new Date(utcMin * 60000).getTimezoneOffset();
  try { return offsetAt(zone, utcMin * 60000); } catch { return 0; }
}
/** A wall minute in zone `from` → the same moment on the wall clock of zone `to` (undefined: the viewer's zone). */
export function shiftZone(wall: number, from: string | undefined, to: string | undefined): number {
  if (from === to) return wall;
  const guess = wall - zoneOffset(from, wall);
  const utc = wall - zoneOffset(from, guess);
  return utc + zoneOffset(to, utc);
}
/** Short name of a zone in a locale ("GMT+3", "UTC"); the zone id when Intl cannot name it. */
export function zoneName(zone: string | undefined, loc: string | undefined): string {
  try {
    const p = new Intl.DateTimeFormat(loc, { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(new Date());
    return p.find((x) => x.type === "timeZoneName")?.value ?? zone ?? "";
  } catch { return zone ?? ""; }
}
/** "Mon 3 Mar, 10:00 – 11:00" for a range on one day (the end's date when it runs past midnight). */
export function rangeText(r: TimeRange, loc: string | undefined, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  const s = splitDateTime(r.start), e = splitDateTime(r.end);
  const t = (m: number): string => dateFormat(loc, { hour: "numeric", minute: "2-digit" }).format(new Date(Date.UTC(2000, 0, 1) + m * 60000));
  return `${dateFormat(loc, o).format(utcDate(s.date))}, ${t(s.minutes)} – ${t(e.minutes)}`;
}
