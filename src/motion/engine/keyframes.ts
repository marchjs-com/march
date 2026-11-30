// Named keyframes and presets: define once, play anywhere (`animate(el, "fadeUp")`, timelines, transitions), and
// export the same definitions as one CSS file (`keyframesCss()`) for pure-CSS use — `class="m-anim-fadeUp"`.
import { normalize, type Frames } from "./tracks.ts";
import { ease, cssFallback, type EaseInput } from "./ease.ts";

export interface Timing {
  /** ms (springs bring their own natural duration when none is given). */
  duration?: number;
  delay?: number;
  endDelay?: number;
  easing?: EaseInput;
  iterations?: number;
  direction?: PlaybackDirection;
  fill?: FillMode;
}
export interface KeyframesDef { readonly name: string; readonly frames: Frames; readonly defaults: Timing; /** Keyframes played instead on a right-to-left element. */ readonly mirror?: string | undefined }

const REG = new Map<string, KeyframesDef | { name: string; use: string; defaults: Timing }>();

/** Register named keyframes with default timing (`mirror`: the keyframes an RTL element plays instead, e.g. a slide
 *  from the inline start). Returns the definition (usable directly with animate()). */
export function keyframes(name: string, frames: Frames, defaults: Timing = {}, mirror?: string): KeyframesDef {
  const def: KeyframesDef = { name, frames, defaults, mirror };
  REG.set(name, def);
  return def;
}
/**
 * Register a named variant of existing keyframes with other default timing, so `animate(el, "modalIn")` plays the
 * frames of `use` with the new duration / easing: `preset("modalIn", "zoomIn", { duration: 180, easing: "spring" })`.
 */
export function preset(name: string, use: string, defaults: Timing = {}): void { REG.set(name, { name, use, defaults }); }

/** Look up keyframes or a preset by name (presets resolve to their keyframes with merged timing). */
export function getKeyframes(name: string): KeyframesDef | null {
  const d = REG.get(name);
  if (!d) return null;
  if ("frames" in d) return d;
  const base = getKeyframes(d.use);
  return base ? { ...base, name, defaults: { ...base.defaults, ...d.defaults } } : null;
}
/** Names of every registered keyframe preset. */
export const keyframeNames = (): string[] => [...REG.keys()];

const kebab = (p: string): string => (p.startsWith("--") ? p : p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
const UNITLESS = /opacity|scale|z-index|^--|flex-grow|order/;
const val = (k: string, v: unknown): string => (typeof v === "number" && !UNITLESS.test(k) ? `${v}px` : String(v));

/**
 * One CSS file from every registered keyframes (or `names`): `@keyframes m-<name>` and a `.m-anim-<name>` class
 * with the default timing. Reduced motion (system or the user setting, `<html data-m-reduced>`) ends them at once.
 * Easings without a CSS form (custom JS functions) fall back to the default curve.
 */
export function keyframesCss({ names, prefix = "m-" }: { names?: string[]; prefix?: string } = {}): string {
  const out: string[] = [];
  const list = names ?? keyframeNames();
  for (const name of list) {
    const def = getKeyframes(name);
    if (!def) continue;
    const id = `${prefix}${name}`;
    if (REG.get(name) && "frames" in REG.get(name)!) {
      const byOff = new Map<number, string[]>();
      for (const t of normalize(def.frames)) {
        t.offsets.forEach((o, i) => {
          const v = t.values[i];
          if (v == null || typeof v === "object") return;
          const arr = byOff.get(o) ?? [];
          arr.push(`${kebab(t.prop)}: ${val(kebab(t.prop), v)}`);
          const e = t.eases[i];
          if (e != null && !arr.some((x) => x.startsWith("animation-timing-function"))) { const ez = ease(e, "linear"); if (ez.css) arr.push(`animation-timing-function: ${ez.css}`); }
          byOff.set(o, arr);
        });
      }
      const body = [...byOff.keys()].sort((a, b) => a - b).map((o) => `  ${Math.round(o * 10000) / 100}% { ${byOff.get(o)!.join("; ")}; }`).join("\n");
      out.push(`@keyframes ${id} {\n${body}\n}`);
    }
    const d = def.defaults;
    const e = ease(d.easing ?? "out");
    const dur = d.duration ?? e.duration ?? 300;
    const kf = REG.get(name) && "frames" in REG.get(name)! ? id : `${prefix}${(REG.get(name) as { use: string }).use}`;
    const iter = d.iterations === Infinity ? "infinite" : `${d.iterations ?? 1}`;
    // springs and bounces: linear() for browsers that have it, a close cubic-bezier before it for the rest
    const lin = e.css?.startsWith("linear(") ? ` animation-timing-function: ${e.css};` : "";
    out.push(`.${prefix}anim-${name} { animation: ${kf} ${Math.round(dur)}ms ${cssFallback(e)} ${d.delay ?? 0}ms ${iter} ${d.direction ?? "normal"} ${d.fill ?? "both"};${lin} }`);
    if (def.mirror) out.push(`.${prefix}anim-${name}:dir(rtl) { animation-name: ${prefix}${def.mirror}; }`);
  }
  if (list.length) {
    const sel = list.map((n) => `.${prefix}anim-${n}`).join(", ");
    out.push(`:root[data-m-reduced] :is(${sel}) { animation-duration: 1ms; animation-delay: 0ms; animation-iteration-count: 1; }`);
    out.push(`@media (prefers-reduced-motion: reduce) { :is(${sel}) { animation-duration: 1ms; animation-delay: 0ms; animation-iteration-count: 1; } }`);
  }
  return out.join("\n") + "\n";
}
