// findFreeSlots: common free times of several people (pure, no DOM). Busy times are local "YYYY-MM-DDTHH:mm" ranges
// on one shared clock (`timeZone`); each person may have working hours in their own zone. Candidates every `step`
// minutes are scored (how many are free, breathing room to the next busy block, round start times, earlier days) and
// the best ones that do not overlap are returned, best first.
import { toWall, fromWall, shiftZone, type TimeRange } from "../availability-grid/wall.ts";

/** Working hours: "HH:mm" start and end, the weekdays they apply to (0 = Sunday; default every day) and their zone. */
export interface WorkHours { start: string; end: string; days?: readonly number[] | undefined; timeZone?: string | undefined }
/** Options of findFreeSlots. */
export interface FindSlotsOptions {
  /** Meeting length, minutes. */
  duration: number;
  /** Search from ("YYYY-MM-DDTHH:mm", or a date = its midnight). */
  from: string;
  /** Search until (exclusive; a date = the end of that day). */
  to: string;
  /** Working hours of everyone, or one entry per person (null / undefined: any time). */
  workHours?: WorkHours | null | readonly (WorkHours | null | undefined)[] | undefined;
  /** Candidate start times every `step` minutes (default 15). */
  step?: number | undefined;
  /** The zone the busy times, `from` and `to` are in (default the viewer's). */
  timeZone?: string | undefined;
  /** How many must be free (default everyone). */
  quorum?: number | undefined;
  /** Most suggestions returned (default 6). */
  limit?: number | undefined;
  /** Hours of the day a meeting may use on the shared clock (`{ start: "08:00", end: "20:00" }`; default any). */
  hours?: WorkHours | null | undefined;
}
/** One suggestion: the range, who is free (their indices), the score and the rank (1 = best). */
export interface FreeSlot extends TimeRange { free: number; total: number; who: number[]; score: number; rank: number }

const minutesOf = (s: string): number => { const [h, m] = s.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const endOf = (s: string): number => (s.includes("T") ? toWall(s) : toWall(s) + 1440);
const people = (busy: readonly (readonly TimeRange[])[] | readonly TimeRange[]): (readonly TimeRange[])[] =>
  busy.length && !Array.isArray(busy[0]) ? [busy as readonly TimeRange[]] : [...(busy as readonly (readonly TimeRange[])[])];

/** Is a person inside their working hours for [a, b) (wall minutes on the shared clock)? */
export function atWork(wh: WorkHours | null | undefined, a: number, b: number, zone?: string): boolean {
  if (!wh) return true;
  const pa = shiftZone(a, zone, wh.timeZone ?? zone), day = Math.floor(pa / 1440), m0 = pa - day * 1440, m1 = m0 + (b - a);
  // 1970-01-01 was a Thursday
  if (wh.days && !wh.days.includes((day + 4) % 7)) return false;
  return m0 >= minutesOf(wh.start) && m1 <= minutesOf(wh.end);
}

/** For every step from `from` to `to`: who is free for `duration` minutes from there (indices per start time). */
export function freeAt(busy: readonly (readonly TimeRange[])[] | readonly TimeRange[], o: Omit<FindSlotsOptions, "quorum" | "limit">): { at: number; who: number[] }[] {
  const lists = people(busy).map((l) => l.map((x) => [toWall(x.start), toWall(x.end)] as const).sort((p, q) => p[0] - q[0]));
  const st = Math.max(1, o.step ?? 15), dur = Math.max(1, o.duration), wh = o.workHours;
  const whOf = (i: number): WorkHours | null | undefined => (Array.isArray(wh) ? (wh as readonly (WorkHours | null | undefined)[])[i] : (wh as WorkHours | null | undefined));
  const out: { at: number; who: number[] }[] = [];
  const to = endOf(o.to);
  for (let t = Math.ceil(toWall(o.from) / st) * st; t + dur <= to; t += st) {
    if (o.hours && !atWork(o.hours, t, t + dur)) continue;
    const who: number[] = [];
    lists.forEach((l, i) => { if (atWork(whOf(i), t, t + dur, o.timeZone) && !l.some(([s, e]) => s < t + dur && t < e)) who.push(i); });
    out.push({ at: t, who });
  }
  return out;
}

/**
 * Common free slots, best first: `findFreeSlots([ayseBusy, mertBusy], { duration: 60, from: "2026-03-02T08:00",
 * to: "2026-03-02T20:00", workHours: { start: "09:00", end: "18:00" } })`. `busy` is one list of ranges per person
 * (a single flat list counts as one person).
 */
export function findFreeSlots(busy: readonly (readonly TimeRange[])[] | readonly TimeRange[], o: FindSlotsOptions): FreeSlot[] {
  const lists = people(busy), total = lists.length;
  if (!total || o.duration <= 0) return [];
  const need = Math.min(total, Math.max(1, o.quorum ?? total)), dur = o.duration;
  const walls = lists.map((l) => l.map((x) => [toWall(x.start), toWall(x.end)] as const));
  const day0 = Math.floor(toWall(o.from) / 1440);
  // breathing room: minutes to the nearest busy block of a free person (capped at an hour)
  const room = (t: number, who: number[]): number => Math.min(60, ...who.flatMap((i) => (walls[i] ?? []).map(([s, e]) => (e <= t ? t - e : s >= t + dur ? s - t - dur : 0))));
  const cands = freeAt(lists, o).filter((x) => x.who.length >= need).map((x) => {
    const round = x.at % 60 === 0 ? 3 : x.at % 30 === 0 ? 1.5 : 0;
    const score = (x.who.length / total) * 100 + room(x.at, x.who) / 6 + round - (Math.floor(x.at / 1440) - day0) * 1.5;
    return { ...x, score: Math.round(score * 10) / 10 };
  });
  cands.sort((a, b) => b.score - a.score || a.at - b.at);
  const picked: typeof cands = [];
  for (const c of cands) {
    if (picked.length >= (o.limit ?? 6)) break;
    if (picked.some((p) => p.at < c.at + dur && c.at < p.at + dur)) continue;
    picked.push(c);
  }
  return picked.map((c, i) => ({ start: fromWall(c.at), end: fromWall(c.at + dur), free: c.who.length, total, who: c.who, score: c.score, rank: i + 1 }));
}
