// StageTimer (march/time): the timer of a talk or an event on stage. Counts a duration down (or up as a stopwatch),
// changes phase at the warning and danger limits, counts overtime up in the danger color and pulses. Big digits that
// roll (motion/digits.ts), start / pause / reset / lap / +1 min Buttons, keys Space / R / L / +, laps, a thin progress
// bar. A once-a-second timer (later) moves the clock; the time itself always comes from `now()`.
import "./stage-timer.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { later, on, clamp, type Handler } from "../../../core/util.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { drawDigits, rollDigits } from "../../../motion/digits.ts";
import { formatDuration } from "../../../ui/format.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { Button } from "../../actions/button/index.ts";

messages("tr", {
  "Stage timer": "Sahne zamanlayıcısı",
  "Start": "Başlat",
  "Pause": "Duraklat",
  "Resume": "Sürdür",
  "Reset": "Sıfırla",
  "Lap": "Tur",
  "+1 min": "+1 dk",
  "Laps": "Turlar",
  "Overtime": "Süre aşıldı",
  "Lap {0}": "Tur {0}",
  "{n, plural, one {# minute left} other {# minutes left}}": "{n, plural, other {# dakika kaldı}}",
  "{n, plural, one {# second left} other {# seconds left}}": "{n, plural, other {# saniye kaldı}}",
});

/** Where the timer stands: normal, warning (from `warning`), danger (from `danger`) or overtime (past the duration). */
export type StagePhase = "normal" | "warning" | "danger" | "overtime";
/** One lap: its number, the time at the lap and the time since the previous one (ms). */
export interface StageLap { n: number; at: number; split: number }
/** Texts of the timer (every one replaceable). */
export interface StageTimerLabels {
  name?: string | undefined; start?: string | undefined; pause?: string | undefined; resume?: string | undefined; reset?: string | undefined;
  lap?: string | undefined; add?: string | undefined; laps?: string | undefined; overtime?: string | undefined;
}
/** The timer's own motion: `digits` (roll), `phase` (pop and flash on a phase change), `pulse` (overtime), `laps` (a new lap rises in); each `false` turns it off. */
export interface StageTimerMotion { digits?: boolean | undefined; phase?: boolean | undefined; pulse?: boolean | undefined; laps?: boolean | undefined }

export interface StageTimerProps {
  /** "down" counts the duration down (default), "up" is a stopwatch from 0 (phases still follow the duration when one is set). @tr "down" süreyi geri sayar (varsayılan), "up" 0'dan ileri sayan kronometredir (süre verilmişse evreler yine ona göre). */
  mode?: MaybeFn<"down" | "up" | undefined>;
  /** The duration in ms (default 20 min); 0 in "up" mode: no limit. @tr ms cinsinden süre (varsayılan 20 dk); "up" kipinde 0: sınır yok. */
  duration?: MaybeFn<number | undefined>;
  /** Time left (ms) at which the warning phase starts (default 5 min); `false` none. @tr Uyarı evresinin başladığı kalan süre (ms, varsayılan 5 dk); `false` yok. */
  warning?: MaybeFn<number | false | undefined>;
  /** Time left (ms) at which the danger phase starts (default 1 min); `false` none. @tr Tehlike evresinin başladığı kalan süre (ms, varsayılan 1 dk); `false` yok. */
  danger?: MaybeFn<number | false | undefined>;
  /** Running or not; `bind:running` keeps it in step both ways. @tr Çalışıyor mu; `bind:running` iki yönlü eşler. */
  running?: MaybeFn<boolean | undefined>;
  /** Called with the new running state (what `bind:running` writes). @tr Yeni çalışma durumuyla çağrılır (`bind:running`'in yazdığı). */
  setRunning?: Handler<[running: boolean]> | undefined;
  /** Called when the phase changes, with the time left (ms, negative in overtime). @tr Evre değişince kalan süreyle (ms, aşımda eksi) çağrılır. */
  onPhase?: Handler<[phase: StagePhase, left: number]> | undefined;
  /** Called with each new lap. @tr Her yeni turla çağrılır. */
  onLap?: Handler<[lap: StageLap]> | undefined;
  /** Called after a reset. @tr Sıfırlamadan sonra çağrılır. */
  onReset?: Handler<[]> | undefined;
  /** What "+1 min" adds (ms, default 60 000); `false` hides the button. @tr "+1 dk"nın eklediği süre (ms, varsayılan 60 000); `false` düğmeyi gizler. */
  step?: MaybeFn<number | false | undefined>;
  /** The lap button and list (default true). @tr Tur düğmesi ve listesi (varsayılan true). */
  laps?: MaybeFn<boolean | undefined>;
  /** The buttons (default true); `false` for a display driven by keys or `bind:running`. @tr Düğmeler (varsayılan true); tuşlarla ya da `bind:running` ile sürülen bir ekran için `false`. */
  controls?: MaybeFn<boolean | undefined>;
  /** Keys Space (start / pause), R (reset), L (lap), + (add): "self" when the timer has focus (default), "global" anywhere on the page outside fields, `false` none. @tr Space (başlat / duraklat), R (sıfırla), L (tur), + (ekle) tuşları: zamanlayıcı odaktayken "self" (varsayılan), alanlar dışında sayfanın her yerinde "global", `false` yok. */
  keys?: MaybeFn<"self" | "global" | false | undefined>;
  /** "card" (default) or "full": fills its box with digits as big as the width allows (fullscreen, a stage screen). @tr "card" (varsayılan) ya da "full": kutusunu doldurur, rakamlar genişliğin izin verdiği kadar büyük (tam ekran, sahne ekranı). */
  layout?: MaybeFn<"card" | "full" | undefined>;
  /** A heading above the digits: the talk, the speaker. @tr Rakamların üstünde başlık: konuşma, konuşmacı. */
  title?: unknown;
  /** The text of the time: `(ms, phase) => text` (default m:ss, h:mm:ss from an hour, "+" in overtime). @tr Sürenin metni: `(ms, phase) => metin` (varsayılan d:ss, bir saatten sonra s:dd:ss, aşımda "+"). */
  format?: ((ms: number, phase: StagePhase) => string) | undefined;
  /** Your own texts: name, start, pause, resume, reset, lap, add, laps, overtime. @tr Kendi metinleriniz: name, start, pause, resume, reset, lap, add, laps, overtime. */
  labels?: MaybeFn<StageTimerLabels | undefined>;
  /** The clock: `() => epoch ms` (default Date.now); a test clock or server time. @tr Saat: `() => epoch ms` (varsayılan Date.now); test saati ya da sunucu saati. */
  now?: (() => number) | undefined;
  /** Motion: `false` (or "none") stops it all; an object turns parts off (`digits`, `phase`, `pulse`, `laps`). Reduced motion: no motion, no pulse. @tr Hareket: `false` (ya da "none") hepsini kapatır; nesne parçaları kapatır (`digits`, `phase`, `pulse`, `laps`). Azaltılmış harekette hareket ve nabız yok. */
  motion?: MaybeFn<boolean | "none" | StageTimerMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** m:ss, from an hour h:mm:ss. */
export function stageTime(ms: number): string {
  const hrs = Math.floor(Math.max(0, ms) / 36e5);
  return hrs ? `${hrs}:${formatDuration(ms - hrs * 36e5, { pad: true })}` : formatDuration(ms);
}

const isField = (el: EventTarget | null): boolean => {
  const e = el as HTMLElement | null;
  return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable === true);
};

/**
 * `<StageTimer duration={20 * 60e3} bind:running={$on} onPhase={(p) => …} />`, `<StageTimer mode="up" layout="full" />`.
 * The digits are a `role="timer"`; phase changes are said once in a polite live region.
 */
export function StageTimer(props: StageTimerProps): Element {
  const now = (): number => (props.now ?? Date.now)();
  const lab = (): StageTimerLabels => val(props.labels) ?? {};
  const conf = (): StageTimerMotion => { const m = val(props.motion); return m && typeof m === "object" ? m : {}; };
  const moving = (part: keyof StageTimerMotion): boolean => !still(props.motion as MaybeFn<unknown>) && conf()[part] !== false;
  const up = (): boolean => val(props.mode) === "up";
  const extra = signal(0);
  const total = computed(() => { const d = val(props.duration); return Math.max(0, (d ?? (up() ? 0 : 20 * 6e4)) + extra()); });

  // the clock: time banked while paused + the run since the last start; `beat` re-reads it once a second
  const running = signal(!!untrack(() => val(props.running)));
  const beat = signal(0);
  let bank = 0, since = untrack(now), timer: ReturnType<typeof setTimeout> | undefined;
  const fresh = (): number => bank + (running.peek() ? now() - since : 0);
  const elapsed = computed(() => { beat(); running(); return fresh(); });
  const left = computed(() => total() - elapsed());
  const stop = (): void => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const tick = (): void => {
    stop();
    beat.set(beat.peek() + 1);
    if (!running.peek()) return;
    const e = fresh(), r = untrack(total) - e;
    // the next change of the shown second: down counts whole seconds left (rounded up), overtime and up count past ones
    const wait = !up() && r > 0 ? r % 1000 || 1000 : 1000 - ((up() ? e : -r) % 1000);
    timer = later(tick, wait + 10);
  };
  onCleanup(stop);
  const setRun = (on: boolean): void => {
    if (on === running.peek()) return;
    const n = now();
    if (on) since = n; else bank += n - since;
    running.set(on);
    tick();
    if (val(props.running) !== on) props.setRunning?.(on);
  };
  effect(() => { const r = val(props.running); if (r != null) untrack(() => setRun(!!r)); });
  if (running.peek()) tick();
  const toggle = (): void => setRun(!running.peek());

  const laps = signal<StageLap[]>([]);
  const lap = (): void => {
    if (!running.peek() || val(props.laps) === false) return;
    const at = fresh(), prev = laps.peek()[0];
    const l = { n: (prev?.n ?? 0) + 1, at, split: at - (prev?.at ?? 0) };
    laps.set([l, ...laps.peek()]);
    props.onLap?.(l);
  };
  const reset = (): void => {
    const was = running.peek();
    bank = 0; since = now(); extra.set(0); laps.set([]);
    if (was) setRun(false); else tick();
    props.onReset?.();
  };
  const stepMs = (): number | false => { const s = val(props.step); return s === false ? false : s ?? 6e4; };
  const canAdd = (): boolean => stepMs() !== false && total() > 0;
  const add = (): void => { const s = untrack(stepMs); if (s !== false && untrack(total) > 0) { extra.set(extra.peek() + s); tick(); } };

  const phase = computed<StagePhase>(() => {
    if (total() <= 0) return "normal";
    const r = left(), w = val(props.warning), d = val(props.danger);
    if (r <= 0) return "overtime";
    if (d !== false && r <= (d ?? 6e4)) return "danger";
    if (w !== false && r <= (w ?? 5 * 6e4)) return "warning";
    return "normal";
  });
  const shownMs = (): number => {
    const r = left();
    if (up()) return elapsed();
    return r > 0 ? Math.ceil(r / 1000) * 1000 : Math.floor(-r / 1000) * 1000;
  };
  const timeText = computed(() => {
    const p = phase(), ms = shownMs();
    if (props.format) return props.format(ms, p);
    return (p === "overtime" && !up() ? "+" : "") + stageTime(ms);
  });
  const spokenPhase = computed(() => {
    const p = phase(), r = left();
    if (p === "overtime") return lab().overtime ?? t`Overtime`;
    if (p === "normal") return "";
    return r >= 6e4 ? t("{n, plural, one {# minute left} other {# minutes left}}", { n: Math.round(r / 6e4) })
      : t("{n, plural, one {# second left} other {# seconds left}}", { n: Math.ceil(r / 1000) });
  });
  const announce = signal("");

  // the digits roll (down while counting down, up when the number grows)
  const digits = h("span", { class: "m-stage-digits", "aria-hidden": "true" }) as HTMLElement;
  let shownText: string | null = null;
  effect(() => {
    const next = timeText();
    untrack(() => {
      if (shownText === null || !moving("digits") || !digits.isConnected || shownText.length !== next.length) drawDigits(digits, next);
      else if (shownText !== next) rollDigits(digits, shownText, next, { up: up() || phase() === "overtime", duration: 360 });
      shownText = next;
    });
  });
  const halo = h("span", { class: "m-stage-halo", "aria-hidden": "true" }) as HTMLElement;
  const display = h("div", { class: "m-stage-display", role: "timer", "aria-label": () => `${lab().name ?? t`Stage timer`}: ${timeText()}` }, halo, digits) as HTMLElement;

  // phase: pop + flash on a change, a pulse while in overtime and running
  let pulse: Played | null = null, prevPhase = untrack(phase);
  effect(() => {
    const p = phase(), run = running();
    untrack(() => {
      if (p !== prevPhase) {
        const r = left();
        prevPhase = p;
        props.onPhase?.(p, r);
        announce.set(spokenPhase());
        if (moving("phase") && display.isConnected) {
          play(digits, [{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 460, easing: "out" });
          play(halo, [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], { duration: 700, easing: "out" });
        }
      }
      const want = p === "overtime" && run && moving("pulse");
      if (want && !pulse) pulse = play(halo, [{ opacity: 0.12, transform: "scale(.98)" }, { opacity: 0.55, transform: "scale(1.02)" }], { duration: 900, easing: "in-out", iterations: Infinity, direction: "alternate" });
      else if (!want && pulse) { pulse.cancel(); pulse = null; }
    });
  });
  onCleanup(() => pulse?.cancel());

  const progress = computed(() => { const T = total(); return T > 0 ? clamp((up() ? elapsed() : left()) / T, 0, 1) : 0; });
  const bar = h("div", { class: "m-stage-bar", "aria-hidden": "true" },
    h("span", { class: "m-stage-fill", style: () => ({ transform: `scaleX(${progress()})` }) }));

  const isFresh = (): boolean => !running() && elapsed() === 0;
  const toggleText = (): string => (running() ? lab().pause ?? t`Pause` : isFresh() ? lab().start ?? t`Start` : lab().resume ?? t`Resume`);
  // a button's hint and aria-keyshortcuts carry its key while keys are on
  const keyed = (combo: string, name: string, text: () => string): Record<string, unknown> => ({
    title: () => labelWithKey(text(), val(props.keys) === false ? null : combo),
    "aria-keyshortcuts": () => (val(props.keys) === false ? null : name),
  });
  const controls = (): unknown => val(props.controls) !== false && h("div", { class: "m-stage-controls" },
    h(Button, { variant: "primary", class: "m-stage-toggle", onClick: toggle, ...keyed("space", "Space", toggleText) }, toggleText),
    () => val(props.laps) !== false && h(Button, { class: "m-stage-lap", onClick: lap, disabled: () => !running(), ...keyed("l", "L", () => lab().lap ?? t`Lap`) }, () => lab().lap ?? t`Lap`),
    () => canAdd() && h(Button, { variant: "ghost", class: "m-stage-add", onClick: add, ...keyed("+", "+", () => lab().add ?? t`+1 min`) }, () => lab().add ?? t`+1 min`),
    h(Button, { variant: "ghost", class: "m-stage-reset", onClick: reset, disabled: () => isFresh() && extra() === 0, ...keyed("r", "R", () => lab().reset ?? t`Reset`) }, () => lab().reset ?? t`Reset`));

  const lapList = (): unknown => {
    if (val(props.laps) === false) return null;
    const list = laps();
    if (!list.length) return null;
    return h("ol", { class: "m-stage-laps", "aria-label": lab().laps ?? t`Laps` }, list.map((l, i) => {
      const li = h("li", { class: "m-stage-lap-row" },
        h("span", { class: "m-stage-lap-n" }, t`Lap ${l.n}`),
        h("span", { class: "m-stage-lap-split" }, stageTime(l.split)),
        h("span", { class: "m-stage-lap-at" }, stageTime(l.at))) as HTMLElement;
      if (i === 0 && untrack(() => moving("laps"))) play(li, motionPreset("rise"), { duration: 320, easing: "out" });
      return li;
    }));
  };

  // keys: Space start / pause, R reset, L lap, + add (not inside fields, not with modifiers, not Space on a button)
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || isField(e.target)) return;
    const key = e.key.toLowerCase();
    const onControl = e.target !== root && (e.target as HTMLElement | null)?.closest?.("button, a, [role=button]");
    if (key === " " && !onControl) { e.preventDefault(); toggle(); }
    else if (key === "r") { e.preventDefault(); reset(); }
    else if (key === "l") { e.preventDefault(); lap(); }
    else if (key === "+") { e.preventDefault(); add(); }
  };
  const root = h("section", {
    class: () => cx("m-stage", `m-stage-${phase()}`, `m-stage-${val(props.layout) ?? "card"}`, running() && "is-running", val(props.class)),
    "aria-label": () => lab().name ?? t`Stage timer`, tabindex: () => (val(props.keys) === "self" || val(props.keys) == null ? 0 : null),
    onKeyDown: (e: KeyboardEvent) => { if ((val(props.keys) ?? "self") === "self") onKey(e); },
  },
  props.title != null && h("div", { class: "m-stage-title" }, props.title),
  display, bar, controls, lapList,
  h("span", { class: "m-sr-only", "aria-live": "polite" }, announce)) as HTMLElement;
  effect(() => { if (val(props.keys) === "global") untrack(() => on<KeyboardEvent>(document, "keydown", onKey)); });
  return root;
}
