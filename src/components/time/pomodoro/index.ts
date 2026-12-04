// Pomodoro (march/time): a focus / short break / long break cycle around one large ring. The ring (ProgressRing) runs
// down with the time left; a phase change morphs it (it dips, loses its colour and comes back in the next phase's
// colour, and the whole timer follows that colour), breaks breathe gently. The time rolls digit by digit (motion/digits,
// loaded on first use). Phase chips (Segmented), start / pause / skip / reset, session dots (StatusDot), a task field
// and the day's focus total. Space starts / pauses, S skips. Sound and notifications are the app's: `onAlert(phase)`.
import "./pomodoro.css";
import { signal, computed, effect, onCleanup, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);
import { later, on, val, cx, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model, live } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play, type PlayFrames, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { stepForward } from "../../../icons/glyphs/stepForward.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { target } from "../../../icons/glyphs/target.ts";
import { coffee } from "../../../icons/glyphs/coffee.ts";
import { sun } from "../../../icons/glyphs/sun.ts";

/** The three phases of a Pomodoro cycle. */
export type PomodoroPhase = "focus" | "shortBreak" | "longBreak";

/** What onPhase / onComplete receive besides the phase. */
export interface PomodoroInfo {
  /** The phase that ended. */
  from: PomodoroPhase;
  /** Focus sessions done in this cycle (0 after a long break). */
  round: number;
  /** The phase was skipped, not run out. */
  skipped: boolean;
  /** The new phase starts by itself (auto start). */
  auto: boolean;
}

/** Texts of a Pomodoro (each a string or an accessor; defaults are translated). */
export interface PomodoroLabels {
  focus?: MaybeFn<string | undefined>;
  shortBreak?: MaybeFn<string | undefined>;
  longBreak?: MaybeFn<string | undefined>;
  start?: MaybeFn<string | undefined>;
  pause?: MaybeFn<string | undefined>;
  resume?: MaybeFn<string | undefined>;
  skip?: MaybeFn<string | undefined>;
  reset?: MaybeFn<string | undefined>;
  /** Accessible name of the phase chips (default "Phase"). */
  phases?: MaybeFn<string | undefined>;
  /** Accessible name of the task field (default "Task"). */
  task?: MaybeFn<string | undefined>;
  /** Placeholder of the task field (default "What are you focusing on?"). */
  taskPlaceholder?: MaybeFn<string | undefined>;
  /** Before the day's focus total (default "Focus today"). */
  today?: MaybeFn<string | undefined>;
  /** Accessible name of the session dots: `(done, of) => text` (default "2 of 4 sessions done"). */
  sessions?: ((done: number, of: number) => string) | undefined;
  /** Said when a phase starts: `(phase name) => text` (default "Short break started"). */
  started?: ((phase: string) => string) | undefined;
}

/** The motion of a Pomodoro: each part on, off or your own keyframes. */
export interface PomodoroMotion {
  /** The ring's morph on a phase change (dip, colour change, back). `false`: the colour just changes. */
  morph?: boolean | PlayFrames | undefined;
  /** The gentle breathing of the ring during a running break. */
  breathe?: boolean | PlayFrames | undefined;
  /** The time rolls digit by digit (`false`: plain text). */
  digits?: boolean | undefined;
  /** ms of the morph (default 680). */
  duration?: number | undefined;
}

export interface PomodoroProps {
  /** Focus length in minutes (default 25). @tr Odak süresi, dakika (varsayılan 25). */
  focus?: MaybeFn<number | undefined>;
  /** Short break in minutes (default 5). @tr Kısa mola, dakika (varsayılan 5). */
  shortBreak?: MaybeFn<number | undefined>;
  /** Long break in minutes (default 15). @tr Uzun mola, dakika (varsayılan 15). */
  longBreak?: MaybeFn<number | undefined>;
  /** A long break after every N focus sessions (default 4); also the number of session dots. @tr Her N odak oturumundan sonra uzun mola (varsayılan 4); oturum noktalarının sayısı da budur. */
  longEvery?: MaybeFn<number | undefined>;
  /** Breaks start by themselves when a focus session ends. @tr Odak oturumu bitince mola kendiliğinden başlar. */
  autoStartBreaks?: MaybeFn<boolean | undefined>;
  /** Focus starts by itself when a break ends. @tr Mola bitince odak kendiliğinden başlar. */
  autoStartFocus?: MaybeFn<boolean | undefined>;
  /** The current phase (`bind:phase`; default "focus"). @tr Şu anki evre (`bind:phase`; varsayılan "focus"). */
  phase?: PomodoroPhase | undefined;
  /** Writes the phase back (set by `bind:phase`). @tr Evreyi geri yazar (`bind:phase` bunu verir). */
  setPhase?: ((p: PomodoroPhase) => void) | undefined;
  /** The task worked on (`bind:task`). @tr Üzerinde çalışılan iş (`bind:task`). */
  task?: string | undefined;
  /** Writes the task back (set by `bind:task`). @tr İşi geri yazar (`bind:task` bunu verir). */
  setTask?: ((v: string) => void) | undefined;
  /** The task field: `false` hides it. @tr İş alanı: `false` gizler. */
  taskField?: boolean | undefined;
  /** Focus time of the day in ms (`bind:focusToday`): running focus adds to it; the app keeps it per day. @tr Günün odak süresi, ms (`bind:focusToday`): çalışan odak buna ekler; uygulama günlük saklar. */
  focusToday?: number | undefined;
  /** Writes the day's focus time back (set by `bind:focusToday`). @tr Günün odak süresini geri yazar (`bind:focusToday` bunu verir). */
  setFocusToday?: ((ms: number) => void) | undefined;
  /** The day's focus total under the controls: `false` hides it. @tr Denetimlerin altındaki günlük odak toplamı: `false` gizler. */
  showToday?: boolean | undefined;
  /** What the ring shows: "remaining" (default, it runs down) or "elapsed" (it fills up). @tr Halkanın gösterdiği: "remaining" (varsayılan, azalır) ya da "elapsed" (dolar). */
  ring?: MaybeFn<"remaining" | "elapsed" | undefined>;
  /** Ring diameter in px (default 260). @tr Halka çapı, px (varsayılan 260). */
  size?: MaybeFn<number | undefined>;
  /** Ring thickness in px (default 14). @tr Halka kalınlığı, px (varsayılan 14). */
  thickness?: MaybeFn<number | undefined>;
  /** Theme colour token per phase (default focus "brand-orange", shortBreak "brand-green", longBreak "brand-blue"). @tr Evre başına tema renk belirteci (varsayılan focus "brand-orange", shortBreak "brand-green", longBreak "brand-blue"). */
  colors?: Partial<Record<PomodoroPhase, ColorToken>> | undefined;
  /** Texts and accessible names (see PomodoroLabels). @tr Metinler ve erişilebilir adlar (bkz. PomodoroLabels). */
  labels?: PomodoroLabels | undefined;
  /** Keys: true (default: Space and S while the focus is inside), "global" (anywhere on the page except text fields) or false. @tr Tuşlar: true (varsayılan: odak içerideyken Space ve S), "global" (sayfanın her yerinde, metin alanları hariç) ya da false. */
  keys?: boolean | "global" | undefined;
  /** Motion: `false` none; or `{ morph, breathe, digits, duration }`, each part on, off or your own keyframes. Reduced motion: none. @tr Hareket: `false` yok; ya da `{ morph, breathe, digits, duration }`, her parça açık, kapalı ya da kendi keyframe'lerin. Azaltılmış harekette yok. */
  motion?: MaybeFn<boolean | PomodoroMotion | undefined>;
  /** A new phase began (after a run-out, a skip or a chip). @tr Yeni bir evre başladı (süre bitince, atlayınca ya da çipten). */
  onPhase?: Handler<[phase: PomodoroPhase, info: PomodoroInfo]> | undefined;
  /** A phase ran out (not on skip). @tr Bir evrenin süresi bitti (atlamada çağrılmaz). */
  onComplete?: Handler<[phase: PomodoroPhase, info: PomodoroInfo]> | undefined;
  /** The moment for a sound or a notification: a phase ran out, `next` begins. March plays nothing itself. @tr Ses ya da bildirim anı: bir evre bitti, `next` başlıyor. March kendisi bir şey çalmaz. */
  onAlert?: Handler<[phase: PomodoroPhase, next: PomodoroPhase]> | undefined;
  /** The timer started or went on. @tr Sayaç başladı ya da sürdü. */
  onStart?: Handler<[phase: PomodoroPhase]> | undefined;
  /** The timer was paused. @tr Sayaç duraklatıldı. */
  onPause?: Handler<[phase: PomodoroPhase, left: number]> | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const PHASES: readonly PomodoroPhase[] = ["focus", "shortBreak", "longBreak"];
const COLORS: Record<PomodoroPhase, ColorToken> = { focus: "brand-orange", shortBreak: "brand-green", longBreak: "brand-blue" };
const ICONS = { focus: target, shortBreak: coffee, longBreak: sun };
/** The default morph: the ring dips, turns grey and comes back (the colour changes at the bottom of the dip). */
export const POMODORO_MORPH: PlayFrames = [
  { transform: "scale(1) rotate(0deg)", filter: "saturate(1) blur(0px)" },
  { transform: "scale(.9) rotate(-10deg)", filter: "saturate(0) blur(1.5px)", offset: 0.45 },
  { transform: "scale(1) rotate(0deg)", filter: "saturate(1) blur(0px)" },
];
/** The default breathing during breaks (played back and forth). */
export const POMODORO_BREATHE: PlayFrames = { transform: ["scale(.985)", "scale(1.025)"] };

/** A day total: "1 h 25 min", "40 min". */
const total = (ms: number): string => {
  const m = Math.floor(ms / 60000), hr = Math.floor(m / 60);
  return hr ? t`${hr} h ${m % 60} min` : t`${m} min`;
};
const typing = (el: unknown): boolean => {
  const e = el as HTMLElement | null;
  return !!e && (e.tagName === "INPUT" || e.tagName === "TEXTAREA" || e.tagName === "SELECT" || e.isContentEditable);
};

/** `<Pomodoro bind:task={$task} bind:focusToday={$today} onAlert={(p) => chime()} />` */
export function Pomodoro(props: PomodoroProps): Element {
  const L = props.labels ?? {};
  const name = (p: PomodoroPhase): string => val(L[p]) ?? (p === "focus" ? t`Focus` : p === "shortBreak" ? t`Short break` : t`Long break`);
  const minutes = (p: PomodoroPhase): number => Math.max(0, Number(val(p === "focus" ? props.focus : p === "shortBreak" ? props.shortBreak : props.longBreak) ?? (p === "focus" ? 25 : p === "shortBreak" ? 5 : 15)));
  const every = (): number => Math.max(1, Math.round(val(props.longEvery) ?? 4));
  const colorOf = (p: PomodoroPhase): ColorToken => props.colors?.[p] ?? COLORS[p];
  const M = (): PomodoroMotion | false => { const m = val(props.motion); return m === false || still(m as never) ? false : m === true || m == null ? {} : m; };
  const part = <K extends "morph" | "breathe" | "digits">(k: K): PomodoroMotion[K] | false => { const m = M(); return m ? (m[k] ?? true) : false; };

  const [phase, writePhase] = model<PomodoroPhase>(props, "focus", "phase");
  const [task, setTask] = model<string>(props, "", "task");
  const [today, setToday] = model<number>(props, 0, "focusToday");
  const length = computed(() => minutes(phase()) * 60000);
  const left = signal(untrack(length));
  const running = signal(false);
  const round = signal(0);
  const shown = signal(untrack(phase)); // the phase the colours show (changes at the bottom of the morph)
  const said = signal("");

  // the clock: one timeout to the next whole second (drift-free: the end time is fixed when it starts)
  let timer: ReturnType<typeof setTimeout> | undefined, endsAt = 0, last = 0;
  const stop = (): void => { clearTimeout(timer); timer = undefined; };
  onCleanup(stop);
  const count = (now: number): void => { if (untrack(phase) === "focus") setToday(untrack(today) + Math.max(0, now - last)); last = now; };
  const tick = (): void => {
    timer = undefined;
    if (!running.peek()) return;
    const now = Date.now();
    count(now);
    const rest = Math.max(0, endsAt - now);
    left.set(rest);
    if (rest <= 0) next(false);
    else timer = later(tick, rest % 1000 || 1000);
  };
  const start = (): void => {
    if (running.peek() || left.peek() <= 0) return;
    last = Date.now(); endsAt = last + left.peek();
    running.set(true);
    timer = later(tick, left.peek() % 1000 || 1000);
    props.onStart?.(untrack(phase));
  };
  const pause = (): void => {
    if (!running.peek()) return;
    const now = Date.now();
    count(now);
    stop(); running.set(false); left.set(Math.max(0, endsAt - now));
    props.onPause?.(untrack(phase), left.peek());
  };
  const toggle = (): void => (running.peek() ? pause() : start());
  const go = (p: PomodoroPhase, run: boolean): void => {
    stop(); running.set(false);
    if (p !== untrack(phase)) writePhase(p);
    left.set(minutes(p) * 60000);
    if (run) start();
  };
  /** The phase ends: run out (`skipped` false) or skipped. */
  const next = (skipped: boolean): void => {
    if (skipped && running.peek()) count(Date.now());
    stop(); running.set(false);
    const from = untrack(phase);
    const r = from === "focus" ? round.peek() + 1 : from === "longBreak" ? 0 : round.peek();
    const to: PomodoroPhase = from === "focus" ? (r % every() === 0 ? "longBreak" : "shortBreak") : "focus";
    const auto = !!val(to === "focus" ? props.autoStartFocus : props.autoStartBreaks);
    round.set(r);
    const info: PomodoroInfo = { from, round: r, skipped, auto };
    if (!skipped) { left.set(0); props.onComplete?.(from, info); props.onAlert?.(from, to); }
    go(to, auto);
    said.set(L.started ? L.started(name(to)) : t`${name(to)} started`);
    props.onPhase?.(to, info);
  };
  const reset = (): void => {
    // a second press on a full, stopped timer clears the cycle's dots
    if (!running.peek() && left.peek() === length()) round.set(0);
    go(untrack(phase), false);
  };
  const choose = (p: PomodoroPhase): void => {
    if (p === untrack(phase)) return;
    const from = untrack(phase);
    go(p, false);
    said.set(L.started ? L.started(name(p)) : t`${name(p)} started`);
    props.onPhase?.(p, { from, round: round.peek(), skipped: true, auto: false });
  };
  // a phase set from outside (bind:phase) stops and fills the timer; a new length while it stands full is taken over
  let full = untrack(length), was = untrack(phase);
  effect(() => {
    const p = phase(), n = length();
    untrack(() => {
      if (p !== was) { was = p; stop(); running.set(false); left.set(n); }
      else if (!running() && (left() === full || left() === 0)) left.set(n);
      full = n;
    });
  });

  const ringP = computed(() => { const n = length(); return n ? (val(props.ring) === "elapsed" ? n - left() : left()) / n : 0; });
  const time = computed(() => { const s = Math.ceil(left() / 1000); return formatDuration(s * 1000, { pad: true }); });
  const done = computed(() => { const r = round(); return r === 0 ? 0 : ((r - 1) % every()) + 1; });

  const label = (k: "start" | "pause" | "resume" | "skip" | "reset", def: () => string): (() => string) => () => val(L[k]) ?? def();
  const digits = h("span", { class: "m-pomodoro-digits", "aria-hidden": "true" }) as HTMLElement;
  const halo = h("span", { class: "m-pomodoro-halo", "aria-hidden": "true" }) as HTMLElement;
  const ringBox = h("div", { class: "m-pomodoro-ring", "aria-hidden": "true" },
    h(ProgressRing, { value: live(() => ringP() * 1000), max: 1000, size: live(() => val(props.size) ?? 260), thickness: live(() => val(props.thickness) ?? 14),
      color: live(() => colorOf(shown())), format: () => "", label: live(() => name(shown())) })) as HTMLElement;
  const face = h("div", { class: "m-pomodoro-face" },
    halo, ringBox,
    h("div", { class: "m-pomodoro-center" },
      h("span", { class: "m-pomodoro-phase" }, () => name(shown())),
      h("span", { class: "m-pomodoro-time", role: "timer", "aria-live": "off", "aria-atomic": "true", "aria-label": () => `${name(phase())}: ${time()}` },
        digits),
      h("span", { class: "m-pomodoro-dots", role: "img", "aria-label": () => (L.sessions ? L.sessions(done(), every()) : t`${done()} of ${every()} sessions done`) },
        () => Array.from({ length: every() }, (_, i) => h(StatusDot, { class: "m-pomodoro-dot", tone: "primary", size: "sm", hollow: () => i >= done(),
          pulse: () => running() && phase() === "focus" && i === done() % every() && done() < every() ? "ring" : false }))))) as HTMLElement;
  effect(() => { const s = val(props.size) ?? 260; setStyle(face, { "--m-pomodoro-size": `${s}px` }); });

  const root = h("div", {
    class: () => cx("m-pomodoro", `is-${shown()}`, running() && "is-running", val(props.class)), "data-m-color": () => colorOf(shown()),
    role: "group", "aria-label": () => t`Pomodoro timer`,
    onKeyDown: (e: KeyboardEvent) => { if (props.keys !== "global" && props.keys !== false) key(e); },
  },
    h(Segmented, { class: "m-pomodoro-phases", indicator: "slide" as const, size: "sm" as const, "aria-label": live(() => val(L.phases) ?? t`Phase`),
      options: () => PHASES.map((p) => ({ value: p, label: name(p), icon: ICONS[p] })), value: live(() => phase()), onChange: (p: unknown) => choose(p as PomodoroPhase) }),
    face,
    h("div", { class: "m-pomodoro-controls" },
      h(IconButton, { class: "m-pomodoro-reset", icon: rotateCcw, label: label("reset", () => t`Reset`), onClick: reset }),
      h(Button, { class: "m-pomodoro-toggle", variant: "primary", size: "lg", shape: "pill", icon: () => (running() ? pauseIcon : playIcon), onClick: toggle,
        "aria-keyshortcuts": "Space" }, () => (running() ? label("pause", () => t`Pause`)() : left() < length() && left() > 0 ? label("resume", () => t`Resume`)() : label("start", () => t`Start`)())),
      h(IconButton, { class: "m-pomodoro-skip", icon: stepForward, label: label("skip", () => t`Skip`), onClick: () => next(true), "aria-keyshortcuts": "S" })),
    props.taskField === false ? null : h("div", { class: "m-pomodoro-task" },
      h(TextInput, { value: live(() => task()), setValue: setTask, placeholder: live(() => val(L.taskPlaceholder) ?? t`What are you focusing on?`), "aria-label": live(() => val(L.task) ?? t`Task`) })),
    props.showToday === false ? null : h("p", { class: "m-pomodoro-today" },
      h("span", { class: "m-pomodoro-today-label" }, () => val(L.today) ?? t`Focus today`), " ",
      h("strong", { class: "m-pomodoro-today-value" }, () => total(today()))),
    h(LiveStatus, { visible: false, text: () => said() })) as HTMLElement;

  // keys: Space starts / pauses (not on a button: it presses that one), S skips; never while typing
  function key(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    const onControl = (e.target as HTMLElement | null)?.closest?.("button, a, [role=radio]");
    if (e.key === " " && !onControl) { e.preventDefault(); toggle(); }
    else if (e.key === "s" || e.key === "S") { e.preventDefault(); next(true); }
  }
  if (props.keys === "global") on<KeyboardEvent>(globalThis.document, "keydown", key);

  // the time: drawn plain, rolled digit by digit once motion/digits has loaded (a light module of its own)
  let roll: typeof import("../../../motion/digits.ts") | null = null, loading = false, prev = "";
  effect(() => {
    const s = time();
    untrack(() => {
      if (roll && part("digits") && prev && prev !== s) roll.rollDigits(digits, prev, s, { up: false, duration: 260, stagger: 18 });
      else if (!roll || prev !== s) { digits.replaceChildren(...[...s].map((ch) => h("span", { class: /\d/.test(ch) ? "m-roll-d" : "m-roll-s" }, ch))); }
      prev = s;
      if (!roll && !loading && part("digits")) { loading = true; void import("../../../motion/digits.ts").then((m) => { roll = m; }, () => {}); }
    });
  });

  // phase change: the morph (the colours change at the bottom of the dip)
  let morph: Played | null = null;
  effect(() => {
    const p = phase();
    untrack(() => {
      if (p === shown.peek()) return;
      const f = part("morph");
      if (!f) { shown.set(p); return; }
      const m = M(), dur = (m && m.duration) || 680;
      morph?.cancel();
      morph = play(ringBox, f === true ? POMODORO_MORPH : f, { duration: dur, easing: "in-out", fill: "none" });
      play(halo, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.8)", offset: 0.45 }, { opacity: 1, transform: "scale(1)" }], { duration: dur, easing: "in-out", fill: "none" });
      later(() => shown.set(untrack(phase)), Math.round(dur * 0.45));
    });
  });
  // breaks breathe while they run
  let breath: Played | null = null;
  effect(() => {
    const on = running() && phase() !== "focus", f = part("breathe");
    untrack(() => {
      breath?.cancel(); breath = null;
      if (on && f) breath = play(face, f === true ? POMODORO_BREATHE : f, { duration: 4200, iterations: Infinity, direction: "alternate", easing: "in-out", fill: "none" });
    });
  });
  onCleanup(() => { breath?.cancel(); morph?.cancel(); });
  return root;
}
