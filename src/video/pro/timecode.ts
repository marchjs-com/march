// Timecode and transport (march/video/pro/timecode): SMPTE timecode (drop frame for 29.97 and 59.94), the
// go-to-timecode parser, J-K-L shuttle rates, shuttle-ring and jog-wheel mapping. Pure functions.
//
// Pseudocode:
//   FORMAT time (frames → HH:MM:SS:FF, drop frame with ";")
//   DERIVE frames from typed text (absolute, relative +/-, digits fill from the right, seconds "1.5s")
//   ON key J|K|L → DERIVE rate (J back faster, L forward faster, K stop, K+J / K+L slow)
//   DERIVE rate from shuttle ring position; frames from jog wheel turns

/** True for the NTSC rates that use drop-frame timecode. */
export const isDropFrame = (fps: number): boolean => Math.abs(fps - 29.97) < 0.01 || Math.abs(fps - 59.94) < 0.01;

/** Timecode of a frame count. Drop-frame rates skip frame numbers 0 and 1 (2 and 3 at 59.94) at most minute starts. */
export function framesToTimecode(frames: number, fps: number, drop = isDropFrame(fps)): string {
  const neg = frames < 0;
  let f = Math.abs(Math.round(frames));
  const nominal = Math.round(fps);
  if (drop) {
    const d = nominal === 60 ? 4 : 2;
    const perMin = nominal * 60 - d;
    const per10 = perMin * 10 + d;
    const tens = Math.floor(f / per10), rem = f % per10;
    f += 9 * d * tens + (rem > d ? d * Math.floor((rem - d) / perMin) : 0);
  }
  const ff = f % nominal, s = Math.floor(f / nominal), ss = s % 60, mm = Math.floor(s / 60) % 60, hh = Math.floor(s / 3600);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${neg ? "-" : ""}${p(hh)}:${p(mm)}:${p(ss)}${drop ? ";" : ":"}${p(ff)}`;
}

/** Frame count of a timecode string ("01:00:00:00", "01:00:00;00"). */
export function timecodeToFrames(tc: string, fps: number): number {
  const neg = tc.trim().startsWith("-");
  const parts = tc.replace(/^[-+]/, "").split(/[:;.]/).map((x) => parseInt(x, 10) || 0);
  while (parts.length < 4) parts.unshift(0);
  const [hh, mm, ss, ff] = parts.slice(-4) as [number, number, number, number];
  const nominal = Math.round(fps);
  let f = ((hh * 60 + mm) * 60 + ss) * nominal + ff;
  if (isDropFrame(fps) && /;/.test(tc)) {
    const d = nominal === 60 ? 4 : 2;
    const mins = hh * 60 + mm;
    f -= d * (mins - Math.floor(mins / 10));
  }
  return neg ? -f : f;
}

/** Timecode of a time in seconds. */
export const timecode = (t: number, fps: number): string => framesToTimecode(Math.round(t * fps), fps);

/**
 * What the go-to field means: `+10` / `-1:00` move from `current` (frames), `1234` fills from the right
 * (00:00:12:34), `1.5s` is seconds, full timecodes are absolute. Returns the target frame, or undefined.
 */
export function parseGoTo(text: string, fps: number, current = 0): number | undefined {
  const s = text.trim();
  if (!s) return undefined;
  const rel = /^[+-]/.test(s) ? (s[0] === "-" ? -1 : 1) : 0;
  const body = rel ? s.slice(1) : s;
  let frames: number;
  const sec = /^(\d+(?:\.\d+)?)s$/i.exec(body);
  if (sec) frames = Math.round(parseFloat(sec[1]!) * fps);
  else if (/^\d+$/.test(body)) {
    if (rel) frames = parseInt(body, 10);
    else {
      const p = body.padStart(8, "0").slice(-8);
      frames = timecodeToFrames(`${p.slice(0, 2)}:${p.slice(2, 4)}:${p.slice(4, 6)}:${p.slice(6, 8)}`, fps);
    }
  } else if (/^[\d:;.]+$/.test(body)) frames = timecodeToFrames(body, fps);
  else return undefined;
  return rel ? current + rel * frames : frames;
}

/** J-K-L shuttle state. */
export interface ShuttleState {
  rate: number;
  /** K is held down (J or L then play slowly). */
  k: boolean;
}

/** Forward rates L steps through (J the same, negative). */
export const JKL_RATES = [1, 2, 4, 8, 16] as const;

/**
 * The next state after a J, K or L key goes down (`down`) or up. Repeated L speeds up, J reverses and speeds up, K
 * pauses; J or L with K held plays at a quarter speed (frame-accurate jogging); K released while slow stops.
 */
export function jkl(state: ShuttleState, key: "j" | "k" | "l", down: boolean, rates: readonly number[] = JKL_RATES, slow = 0.25): ShuttleState {
  if (key === "k") return down ? { rate: 0, k: true } : { rate: Math.abs(state.rate) === slow ? 0 : state.rate, k: false };
  if (!down) return state.k && Math.abs(state.rate) === slow ? { rate: 0, k: true } : state;
  const dir = key === "l" ? 1 : -1;
  if (state.k) return { rate: dir * slow, k: true };
  const cur = state.rate * dir;
  if (cur <= 0) return { rate: dir * rates[0]!, k: false };
  const i = rates.findIndex((r) => r > cur + 1e-9);
  return { rate: dir * (i < 0 ? rates[rates.length - 1]! : rates[i]!), k: false };
}

/** Rate of a shuttle ring position -1..1 (centre stops; ends reach ±max; a dead zone around the centre). */
export function shuttleRate(pos: number, max = 16, dead = 0.06): number {
  const a = Math.abs(pos);
  if (a < dead) return 0;
  const u = (a - dead) / (1 - dead);
  // 0.1× near the centre up to max at the end, exponential so slow speeds get most of the travel.
  const r = 0.1 * Math.pow(max / 0.1, u);
  return Math.sign(pos) * Math.round(r * 100) / 100;
}

/** Frames to move for a jog-wheel turn (degrees); `perTurn` frames per full turn. */
export const jogFrames = (degrees: number, perTurn = 30): number => Math.trunc((degrees / 360) * perTurn);
