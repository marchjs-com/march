// UsageMeter (march/app): how much of a quota is used. One or several resources (storage, API calls, seats, tokens),
// each a bar (Progress) or a ring (ProgressRing); a resource with `parts` is one stacked bar (photos · videos · files).
// Used / limit in bytes or counts, the tone turns warn / danger past the thresholds (the bar, the numbers and a badge),
// what is left or how far over, a "Resets in 3 days" line and an upgrade button. Values glide to new numbers on the
// motion engine (track: a spring per resource), so a refresh reads as a change, not a jump.
import "./usage-meter.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { cx, val, icon as iconOf, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { colorAttr, withColor, type ColorToken } from "../../../theme/colors.ts";
import { formatCount } from "../../../ui/format.ts";
import { ownPart } from "../../../ui/parts.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { track } from "../../../motion/engine/value.ts";
import { play } from "../../../motion/play.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { PanelHeader } from "../../layout/panel-header/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { Handler } from "../../../core/util.ts";

messages("tr", {
  "{0} of {1}": "{0} / {1}", "{0} left": "{0} kaldı", "Over by {0}": "{0} aşıldı", "Unlimited": "Sınırsız", "Resets {0}": "{0} sıfırlanır",
  "Upgrade": "Yükselt", "Almost full": "Neredeyse dolu", "Almost out": "Bitmek üzere", "Limit reached": "Sınıra ulaşıldı", "Usage": "Kullanım",
});

/** How numbers are written: "bytes" (1.2 GB), "count" (12K, the default), "number" (every digit) or your own function. */
export type UsageFormat = "bytes" | "count" | "number" | ((n: number) => string);
/** The state of a resource against its thresholds. */
export type UsageLevel = "ok" | "warn" | "danger";
/** One part of a stacked bar. */
export interface UsagePart {
  /** Name in the legend ("Photos"). */
  label: string;
  /** Amount of this part (same unit as `used`). */
  value: number;
  /** Theme color token (default cat-1, cat-2… in order). */
  color?: ColorToken | undefined;
}
/** One resource of the meter. */
export interface UsageItem {
  /** Stable key (default: the label). */
  id?: string | number | undefined;
  /** Name ("Storage", "API calls"). */
  label: string;
  /** Amount used. With `parts` and no `used`, the sum of the parts. */
  used?: number | undefined;
  /** The quota; `null` / `Infinity` / 0: unlimited. */
  limit?: number | null | undefined;
  /** Number format of this resource (default: the meter's `format`). */
  format?: UsageFormat | undefined;
  /** Parts of the amount: one stacked bar with a legend. */
  parts?: readonly UsagePart[] | undefined;
  /** Icon before the name. */
  icon?: IconProp;
  /** Theme color token of the bar (default: the meter's `color`). */
  color?: ColorToken | undefined;
  /** Small text under the bar (a node or text). */
  hint?: unknown;
  /** When this resource resets (Date, epoch ms or ISO text): "Resets in 3 days". */
  resetsAt?: Date | number | string | undefined;
}

/** Texts of the meter; each default is the built-in (translated) text. */
export interface UsageMeterLabels {
  /** "12 GB of 15 GB". */
  of?: ((used: string, limit: string) => string) | undefined;
  /** "3 GB left". */
  left?: ((rest: string) => string) | undefined;
  /** "Over by 1 GB". */
  over?: ((by: string) => string) | undefined;
  /** "Unlimited" (a resource without a limit). */
  unlimited?: string | undefined;
  /** "Resets in 3 days" (`when` is the relative time, "in 3 days"). */
  resets?: ((when: string) => string) | undefined;
  /** Badge at the warn level ("Almost full"). */
  warn?: string | undefined;
  /** Badge at the danger level ("Almost out"). */
  danger?: string | undefined;
  /** Badge at or over the limit ("Limit reached"). */
  full?: string | undefined;
  /** Text of the upgrade button ("Upgrade"). */
  upgrade?: unknown;
}

/** Motion of the meter: `false` / "none" jumps to new values; an object tunes the spring. */
export interface UsageMeterMotion {
  /** Spring stiffness of the gliding values (default 120). */
  stiffness?: number | undefined;
  /** Spring damping (default 20). */
  damping?: number | undefined;
  /** The level badge pops in when a threshold is crossed (default true). */
  badge?: boolean | undefined;
}

export interface UsageMeterProps {
  /** Several resources, each with its own bar. @tr Birden çok kaynak, her birinin kendi çubuğu. */
  items?: MaybeFn<readonly UsageItem[] | undefined>;
  /** One resource without `items`: its name. @tr `items` olmadan tek kaynak: adı. */
  label?: MaybeFn<string | undefined>;
  /** One resource: the amount used. @tr Tek kaynak: kullanılan miktar. */
  used?: MaybeFn<number | undefined>;
  /** One resource: the quota (`null` / `Infinity`: unlimited). @tr Tek kaynak: kota (`null` / `Infinity`: sınırsız). */
  limit?: MaybeFn<number | null | undefined>;
  /** One resource: its parts as a stacked bar (`{ label, value, color }`). @tr Tek kaynak: parçaları, yığılmış çubuk olarak (`{ label, value, color }`). */
  parts?: MaybeFn<readonly UsagePart[] | undefined>;
  /** One resource: the icon before its name. @tr Tek kaynak: adının önündeki ikon. */
  icon?: IconProp;
  /** Heading of the meter (also its accessible name). @tr Ölçerin başlığı (erişilebilir adı da olur). */
  title?: MaybeFn<unknown>;
  /** Number format: "bytes" (1.2 GB), "count" (12K, default), "number" (every digit) or `(n) => text`. @tr Sayı biçimi: "bytes" (1,2 GB), "count" (12 B, varsayılan), "number" (bütün basamaklar) ya da `(n) => metin`. */
  format?: UsageFormat | undefined;
  /** Percent limits of the warn and danger levels (default [75, 90]). @tr Uyarı ve tehlike düzeylerinin yüzde sınırları (varsayılan [75, 90]). */
  thresholds?: MaybeFn<readonly [number, number] | undefined>;
  /** "bar" (default) or "ring" (a ProgressRing per resource; parts are not split). @tr "bar" (varsayılan) ya da "ring" (kaynak başına bir ProgressRing; parçalar ayrılmaz). */
  variant?: MaybeFn<"bar" | "ring" | undefined>;
  /** sm · md (default) · lg. @tr sm · md (varsayılan) · lg. */
  size?: "sm" | "md" | "lg" | undefined;
  /** The percentage beside the numbers. @tr Sayıların yanında yüzde. */
  showPercent?: MaybeFn<boolean | undefined>;
  /** The legend of a stacked bar (default true). @tr Yığılmış çubuğun açıklaması (varsayılan true). */
  legend?: MaybeFn<boolean | undefined>;
  /** "3 GB left" / "Over by 1 GB" under the bar (default true). @tr Çubuğun altında "3 GB kaldı" / "1 GB aşıldı" (varsayılan true). */
  remaining?: MaybeFn<boolean | undefined>;
  /** When the whole quota resets (Date, epoch ms, ISO): "Resets in 3 days" at the foot. @tr Bütün kotanın ne zaman sıfırlanacağı (Date, epoch ms, ISO): altta "3 gün içinde sıfırlanır". */
  resetsAt?: MaybeFn<Date | number | string | undefined>;
  /** Shows the upgrade button and is called by it. @tr Yükseltme düğmesini gösterir ve düğme onu çağırır. */
  onUpgrade?: Handler<[]> | undefined;
  /** When the upgrade button shows: "always" (default), "warn" (from the warn level on), "danger", or false. @tr Yükseltme düğmesinin ne zaman görüneceği: "always" (varsayılan), "warn" (uyarı düzeyinden itibaren), "danger" ya da false. */
  upgrade?: MaybeFn<"always" | "warn" | "danger" | false | undefined>;
  /** Called when a resource changes level: `(level, item)`. @tr Bir kaynak düzey değiştirince çağrılır: `(level, item)`. */
  onLevel?: Handler<[level: UsageLevel, item: UsageItem]> | undefined;
  /** Theme color token of the bars at the ok level (default: the accent). @tr Normal düzeydeki çubukların tema renk belirteci (varsayılan: vurgu rengi). */
  color?: ColorToken | undefined;
  /** Every text the meter writes; each default is the built-in (translated) text. @tr Ölçerin yazdığı tüm metinler; her varsayılan yerleşik (çevrilmiş) metindir. */
  labels?: UsageMeterLabels | undefined;
  /** The level badge of a resource: `false` hides it, a function `(level, item) => node` draws your own. @tr Bir kaynağın düzey rozeti: `false` gizler, `(level, item) => node` fonksiyonu kendinizinkini çizer. */
  badge?: false | ((level: UsageLevel, item: UsageItem) => unknown) | undefined;
  /** Gliding values: `false` / "none" jumps; `{ stiffness, damping, badge }` tunes it (reduced motion jumps too). @tr Kayan değerler: `false` / "none" atlar; `{ stiffness, damping, badge }` ayarlar (azaltılmış harekette de atlar). */
  motion?: boolean | "none" | UsageMeterMotion | undefined;
  /** Extra classes on the meter. @tr Ölçere eklenen sınıflar. */
  class?: ClassProp;
}

const SIZE = { sm: 40, md: 52, lg: 68 } as const;

/** The text of an amount in a format: `formatUsage(1536, "bytes")` → "1.5 KB". */
export function formatUsage(n: number, format: UsageFormat = "count"): string {
  if (typeof format === "function") return format(n);
  if (format === "bytes") return String(applyPipe("bytes", n));
  return formatCount(n, format === "number" ? "full" : "compact");
}

/** The level of a percentage against `[warn, danger]` limits. */
export const usageLevel = (pct: number, [warn, danger]: readonly [number, number] = [75, 90]): UsageLevel => (pct >= danger ? "danger" : pct >= warn ? "warn" : "ok");

const limitOf = (l: number | null | undefined): number | null => (l == null || !isFinite(l) || l <= 0 ? null : l);
const usedOf = (it: UsageItem): number => Math.max(0, it.used ?? (it.parts ?? []).reduce((s, p) => s + Math.max(0, p.value), 0));

/**
 * `<UsageMeter label="Storage" used={$bytes} limit={15e9} format="bytes" onUpgrade={upgrade} />`,
 * `<UsageMeter title="Plan" items={[{ label: "API calls", used: 8200, limit: 10000 }, { label: "Seats", used: 4, limit: 5 }]} resetsAt={nextMonth} />`
 */
export function UsageMeter(props: UsageMeterProps): Element {
  const off = still(props.motion);
  const m = (typeof props.motion === "object" ? props.motion : {}) as UsageMeterMotion;
  // gliding numbers: the engine's track() (a spring), or the value itself when motion is off
  const glide = <T extends number | number[]>(src: () => T): (() => T) => (off ? src : track(src, { spring: { stiffness: m.stiffness ?? 120, damping: m.damping ?? 20 } }));
  const L = (): UsageMeterLabels => props.labels ?? {};
  const thr = (): readonly [number, number] => val(props.thresholds) ?? [75, 90];
  const items = computed((): readonly UsageItem[] => val(props.items) ?? [{ label: val(props.label) ?? t`Usage`, used: val(props.used), limit: val(props.limit), parts: val(props.parts), icon: props.icon }]);
  const pctOf = (it: UsageItem): number => { const l = limitOf(it.limit); return l == null ? 0 : (usedOf(it) / l) * 100; };
  const worst = computed((): UsageLevel => items().reduce<UsageLevel>((w, it) => { const l = usageLevel(pctOf(it), thr()); return l === "danger" || w === "danger" ? "danger" : l === "warn" || w === "warn" ? "warn" : "ok"; }, "ok"));
  const size = props.size ?? "md";
  const ring = (): boolean => val(props.variant) === "ring";

  const row = (index: number): Element => {
    const item = (): UsageItem => items()[index] ?? { label: "" };
    const fmt = (n: number): string => formatUsage(n, item().format ?? props.format ?? "count");
    const limit = (): number | null => limitOf(item().limit);
    const used = glide(() => usedOf(item()));
    const pct = (): number => { const l = limit(); return l == null ? 0 : (used() / l) * 100; };
    const level = computed((): UsageLevel => usageLevel(pct(), thr()));
    // the level of the real values (not the gliding ones): what onLevel reports
    const real = computed((): UsageLevel => usageLevel(pctOf(item()), thr()));
    let seen: UsageLevel | null = null;
    effect(() => { const l = real(); if (seen != null && seen !== l) untrack(() => props.onLevel?.(l, item())); seen = l; });

    const tone = (): "warn" | "danger" | undefined => { const l = level(); return l === "ok" ? undefined : l; };
    const numbers = (): string => {
      const l = limit(), u = fmt(used());
      const text = l == null ? `${u} · ${L().unlimited ?? t`Unlimited`}` : L().of?.(u, fmt(l)) ?? t`${u} of ${fmt(l)}`;
      return val(props.showPercent) && l != null ? `${text} · ${Math.round(pct())}%` : text;
    };
    const spoken = (): string => { const l = limit(), u = fmtReal(); return l == null ? `${u}, ${L().unlimited ?? t`Unlimited`}` : `${L().of?.(u, fmt(l)) ?? t`${u} of ${fmt(l)}`}, ${Math.round(pctOf(item()))}%`; };
    const fmtReal = (): string => fmt(usedOf(item()));

    // the level badge: "Almost full" / "Almost out" / "Limit reached"; it pops in when a threshold is crossed
    let first = true;
    const full = computed(() => pct() >= 100);
    const badge = (): unknown => {
      const l = level(), over = full();
      if (props.badge === false || l === "ok") { first = false; return null; }
      return untrack(() => {
        const node = props.badge ? props.badge(l, item()) : h(Badge, { class: "m-um-badge", tone: l === "danger" ? "danger" : "warn", size: "xs" },
          over ? L().full ?? t`Limit reached` : l === "danger" ? L().danger ?? t`Almost out` : L().warn ?? t`Almost full`);
        if (!first && !off && m.badge !== false && (node as Element)?.nodeType === 1) play(node as Element, motionPreset("pop"), { duration: 360, easing: "back" });
        first = false;
        return node;
      });
    };

    // the bar: one Progress, or a stack of them for parts (the largest sum at the bottom with the track, each part a
    // bare Progress over it filled to its running sum); the engine glides the sums, so Progress follows at once
    const count = computed(() => (item().parts ?? []).length);
    const bar = (): unknown => {
      if (ring()) return null;
      const n = count();
      return untrack(() => {
        const pSize = size === "lg" ? "lg" : size === "sm" ? "sm" : "md";
        if (!n) return h(Progress, { class: "m-um-bar", decorative: true, smooth: false, size: pSize, value: () => (limit() == null ? 0 : used()), get max() { return limit() ?? 1; }, tone, get color() { return item().color ?? props.color; } });
        const sums = glide((): number[] => { let s = 0; return (item().parts ?? []).slice(0, n).map((p) => (s += Math.max(0, p.value))); });
        const scale = (): number => limit() ?? Math.max(1, (sums() as number[])[n - 1] ?? 1);
        const layers: Element[] = [];
        for (let i = n - 1; i >= 0; i--) {
          layers.push(h(Progress, {
            class: cx("m-um-layer", i === n - 1 && "m-um-layer-base"), decorative: true, smooth: false, size: pSize, track: i === n - 1,
            value: () => (sums() as number[])[i] ?? 0, get max() { return scale(); }, get color() { return item().parts?.[i]?.color ?? (`cat-${(i % 8) + 1}` as ColorToken); },
          }) as Element);
        }
        return h("div", { class: () => cx("m-um-stack", level() !== "ok" && `is-${level()}`) }, layers);
      });
    };
    const legend = (): unknown => {
      const parts = item().parts ?? [];
      if (!parts.length || val(props.legend) === false || ring()) return null;
      return h("ul", { class: "m-um-legend" }, parts.map((p, i) => h("li", { class: "m-um-key" },
        withColor(h(StatusDot, { class: "m-um-dot", size: "sm", tone: "primary" }), p.color ?? `cat-${(i % 8) + 1}`),
        h("span", { class: "m-um-key-label" }, p.label), h("span", { class: "m-um-key-value" }, fmt(p.value)))));
    };
    const rest = (): unknown => {
      const l = limit();
      if (l == null || val(props.remaining) === false) return null;
      const left = l - usedOf(item());
      return h("span", { class: cx("m-um-rest", left < 0 && "is-over") }, left < 0 ? L().over?.(fmt(-left)) ?? t`Over by ${fmt(-left)}` : L().left?.(fmt(left)) ?? t`${fmt(left)} left`);
    };
    const resets = (when: unknown): unknown => (when == null ? null : h("span", { class: "m-um-resets" }, (() => { const r = String(applyPipe("relative", when)); return L().resets?.(r) ?? t`Resets ${r}`; })()));
    const foot = (): unknown => {
      const it = item(), parts = legend(), r = rest(), hint = it.hint != null ? h("span", { class: "m-um-hint" }, it.hint) : null, again = resets(it.resetsAt);
      return parts || r || hint || again ? h("div", { class: "m-um-foot" }, parts, hint, again, r) : null;
    };

    return h("div", {
      class: () => cx("m-um-item", `is-${level()}`, ring() && "is-ring"),
      role: "meter", "aria-label": () => item().label, "aria-valuemin": "0",
      "aria-valuemax": () => String(limit() ?? usedOf(item())), "aria-valuenow": () => String(usedOf(item())), "aria-valuetext": spoken,
      "data-m-color": () => colorAttr(item().color ?? props.color),
    },
    () => (ring() ? untrack(() => h(ProgressRing, {
      size: SIZE[size], thickness: size === "sm" ? 5 : 6, value: () => Math.min(100, pct()), label: () => item().label,
      get color(): ColorToken { return level() === "danger" ? "danger" : level() === "warn" ? "warn" : item().color ?? props.color ?? "primary"; }, format: (v: unknown) => `${Math.round(v as number)}%`,
    })) : null),
    h("div", { class: "m-um-body" },
      h("div", { class: "m-um-top", "aria-hidden": "true" },
        h("span", { class: "m-um-label" }, () => { const ic = item().icon; return ic ? iconOf(ic, "m-icon m-um-icon") : null; }, h("span", { class: "m-um-name" }, () => item().label), badge),
        h("span", { class: "m-um-nums" }, numbers)),
      bar,
      h("div", { "aria-hidden": "true", class: "m-um-foot-wrap" }, foot)));
  };

  const keyCount = computed(() => items().length);
  const upgradeShown = (): boolean => {
    if (!props.onUpgrade) return false;
    const u = val(props.upgrade) ?? "always";
    return u === "always" || (u === "warn" && worst() !== "ok") || (u === "danger" && worst() === "danger");
  };
  const upgrade = (): unknown => (upgradeShown() ? untrack(() => h(Button, {
    class: "m-um-upgrade", size: "sm", variant: () => (worst() === "ok" ? "secondary" : "primary"), onClick: () => props.onUpgrade?.(),
  }, ownPart(L().upgrade, () => t`Upgrade`))) : null);
  const resetsAll = (): unknown => {
    const when = val(props.resetsAt);
    if (when == null) return null;
    const r = String(applyPipe("relative", when));
    return h("span", { class: "m-um-resets" }, L().resets?.(r) ?? t`Resets ${r}`);
  };
  const titled = props.title != null;
  return h("section", {
    class: () => cx("m-um", `m-um-${size}`, `is-${worst()}`, val(props.class)),
    role: "group", "aria-label": () => { const x = val(props.title); return typeof x === "string" ? x : t`Usage`; },
  },
  titled ? h(PanelHeader, { class: "m-um-head", size: "sm", title: () => val(props.title), titleAs: "h3", actions: upgrade }) : null,
  h("div", { class: "m-um-list" }, () => { const n = keyCount(); return untrack(() => Array.from({ length: n }, (_, i) => row(i))); }),
  () => { const r = resetsAll(), u = titled ? null : upgrade(); return r || u ? h("div", { class: "m-um-end" }, r, u) : null; });
}
