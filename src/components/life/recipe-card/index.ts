// RecipeCard (march/life): a recipe to cook from. The photo and title on top with the time and the tags; a serving
// scaler (− 4 +) that rescales every amount and writes it as a kitchen fraction (1½ cups, ¾ tsp); amounts as written,
// in metric or in imperial (UnitPicker's convert); ingredients to tick off; steps to follow, the current one lit, each
// with its own timer (a Countdown ring that starts on a press and calls onTimerEnd); a "keep the screen on" button
// (WakeLockToggle) so the phone does not sleep with floury hands.
//
// READ prop recipe, servings (bind), units (bind), checked (bind), step (bind), awake (bind), image, labels, motion
// STATE servings, units, checked ingredients, current step, running timers (local when not bound)
// DERIVE scaled and converted amounts
// COMPOSE Picture, IconButton, Segmented, Checkbox, Countdown, Button, WakeLockToggle, Badge
// ANIMATE amounts roll when the servings change, the current step glides into view (play)
// FORMAT number (kitchen fractions), duration
// EMIT onTimerEnd, onStep
// TRANSLATE every text
import "./recipe-card.css";
import { signal, computed, effect, untrack, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { Picture } from "../../media/picture/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { WakeLockToggle } from "../../device/wake-lock-toggle/index.ts";
import { convert, counterpart, unitOf } from "../../app/unit-picker/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

// Countdown is a lazy part: only a started step timer shows it, so the entry does not carry it; it is drawn under the
// owner of its place, so it is disposed with it.
const lazyCountdown = (p: Record<string, unknown>): HTMLElement => {
  const box = h("span", { class: "m-recipe-cdbox" }) as HTMLElement;
  const owner = getOwner();
  void import("../../time/countdown/index.ts").then((m) => { box.append(runWithOwner(owner, () => h(m.Countdown, p as never)) as Node); });
  return box;
};

/** One ingredient: an amount, an optional unit id ("g", "cup", "tbsp") and the name. @tr Bir malzeme: miktar, isteğe bağlı birim kimliği ("g", "cup", "tbsp") ve adı. */
export interface RecipeIngredient { amount?: number | undefined; unit?: string | undefined; name: string; note?: string | undefined; group?: string | undefined }
/** One step; `minutes` gives it a timer. @tr Bir adım; `minutes` ona bir zamanlayıcı verir. */
export interface RecipeStep { text: string; minutes?: number | undefined }
/** A recipe. @tr Bir tarif. */
export interface Recipe {
  title: string;
  description?: string | undefined;
  image?: string | { src: string; alt?: string; width?: number; height?: number } | undefined;
  /** The servings the amounts are written for. */
  servings: number;
  /** Total time in minutes. */
  minutes?: number | undefined;
  tags?: readonly string[] | undefined;
  ingredients: readonly RecipeIngredient[];
  steps: readonly RecipeStep[];
}

/** Own texts. @tr Kendi metinler. */
export interface RecipeCardLabels {
  servings?: ((n: number) => string) | undefined;
  fewer?: string | undefined;
  more?: string | undefined;
  units?: string | undefined;
  asWritten?: string | undefined;
  metric?: string | undefined;
  imperial?: string | undefined;
  ingredients?: string | undefined;
  steps?: string | undefined;
  step?: ((n: number) => string) | undefined;
  startTimer?: ((minutes: number) => string) | undefined;
  stopTimer?: string | undefined;
  timerDone?: string | undefined;
  awake?: string | undefined;
  minutes?: ((n: number) => string) | undefined;
}

export interface RecipeCardProps {
  /** The recipe. @tr Tarif. */
  recipe: MaybeFn<Recipe>;
  /** Servings to cook; `bind:servings` (default the recipe's). @tr Pişirilecek porsiyon; `bind:servings` (varsayılan tarifinki). */
  servings?: MaybeFn<number | undefined>;
  /** Writes the servings back (`bind:servings`). @tr Porsiyonu geri yazar (`bind:servings`). */
  setServings?: ((v: number) => void) | undefined;
  /** "written" (default), "metric" or "imperial"; `bind:units`. @tr "written" (varsayılan), "metric" ya da "imperial"; `bind:units`. */
  units?: MaybeFn<"written" | "metric" | "imperial" | undefined>;
  /** Writes the units back (`bind:units`). @tr Birimleri geri yazar (`bind:units`). */
  setUnits?: ((v: "written" | "metric" | "imperial") => void) | undefined;
  /** The ticked ingredients (indexes); `bind:checked`. @tr İşaretlenen malzemeler (sıra numaraları); `bind:checked`. */
  checked?: MaybeFn<readonly number[] | undefined>;
  /** Writes the ticked ingredients back (`bind:checked`). @tr İşaretlenen malzemeleri geri yazar (`bind:checked`). */
  setChecked?: ((v: number[]) => void) | undefined;
  /** The current step (index); `bind:step`. @tr Geçerli adım (sıra); `bind:step`. */
  step?: MaybeFn<number | undefined>;
  /** Writes the current step back (`bind:step`). @tr Geçerli adımı geri yazar (`bind:step`). */
  setStep?: ((v: number) => void) | undefined;
  /** Called when a step becomes current. @tr Bir adım geçerli olunca çağrılır. */
  onStep?: Handler<[index: number]> | undefined;
  /** Keep the screen on; `bind:awake`. @tr Ekranı açık tut; `bind:awake`. */
  awake?: MaybeFn<boolean | undefined>;
  /** Writes keep-awake back (`bind:awake`). @tr Ekranı açık tutmayı geri yazar (`bind:awake`). */
  setAwake?: ((v: boolean) => void) | undefined;
  /** The keep-awake button (default true). @tr Ekranı açık tut düğmesi (varsayılan true). */
  wakeLock?: MaybeFn<boolean | undefined>;
  /** The units switch (default true). @tr Birim anahtarı (varsayılan true). */
  unitSwitch?: MaybeFn<boolean | undefined>;
  /** Called when a step's timer ends. @tr Bir adımın zamanlayıcısı bitince çağrılır. */
  onTimerEnd?: Handler<[index: number]> | undefined;
  /** The clock of the timers, `() => epoch ms` (default Date.now). @tr Zamanlayıcıların saati, `() => epoch ms` (varsayılan Date.now). */
  now?: (() => number) | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: RecipeCardLabels | undefined;
  /** false / "none": amounts and steps change without motion (reduced motion does the same). @tr false / "none": miktarlar ve adımlar animasyonsuz değişir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const FRACTIONS: [number, string][] = [[1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [3 / 8, "⅜"], [1 / 2, "½"], [5 / 8, "⅝"], [2 / 3, "⅔"], [3 / 4, "¾"], [7 / 8, "⅞"]];
/** A kitchen amount: whole + a fraction sign where one is close (1½, ¾), else up to two decimals in the page's language. @tr Mutfak miktarı: yakın bir kesir varsa tam + kesir işareti (1½, ¾), yoksa sayfanın dilinde en çok iki ondalık. */
export function formatQuantity(n: number, loc: string = untrack(locale)): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  const whole = Math.floor(n), frac = n - whole;
  if (n >= 20 || (frac > 0.02 && frac < 0.98 && !FRACTIONS.some(([v]) => Math.abs(v - frac) < 0.02))) return new Intl.NumberFormat(loc, { maximumFractionDigits: n >= 20 ? 0 : 2 }).format(n);
  if (frac >= 0.98) return String(whole + 1);
  const f = FRACTIONS.find(([v]) => Math.abs(v - frac) < 0.02)?.[1] ?? "";
  return whole ? `${whole}${f}` : f || "0";
}

/** Scale an amount for `servings` and convert its unit to a system ("metric" / "imperial"; "written" keeps it). @tr Bir miktarı `servings` için ölçekler ve birimini bir sisteme çevirir ("metric" / "imperial"; "written" olduğu gibi bırakır). */
export function scaleIngredient(i: RecipeIngredient, factor: number, system: "written" | "metric" | "imperial" = "written"): { amount: number | undefined; unit: string | undefined } {
  const amount = i.amount == null ? undefined : i.amount * factor;
  const u = unitOf(i.unit);
  if (amount == null || !u || system === "written" || !u.system || u.system === system) return { amount, unit: i.unit };
  const other = counterpart(u);
  return other ? { amount: convert(amount, u, other), unit: other.id } : { amount, unit: i.unit };
}

/** `<RecipeCard recipe={menemen} />`, `<RecipeCard recipe={r} bind:servings={$n} units="metric" />` */
export function RecipeCard(props: RecipeCardProps): Element {
  const L = (): RecipeCardLabels => props.labels ?? {};
  const recipe = (): Recipe => val(props.recipe);
  const [servings, setServings] = model<number>(props, untrack(() => recipe().servings), "servings");
  const [units, setUnits] = model<"written" | "metric" | "imperial">(props, "written", "units");
  const [checked, setChecked] = model<readonly number[]>(props, [], "checked");
  const [step, setStep] = model<number>(props, 0, "step");
  const [awake, setAwake] = model<boolean>(props, false, "awake");
  const timers = signal<Record<number, number>>({});
  const now = (): number => (props.now ?? Date.now)();
  const factor = computed(() => (servings() || 1) / (recipe().servings || 1));
  const fmtMin = (n: number): string => L().minutes?.(n) ?? t`${n} min`;
  const ids = { ing: uid("m-recipe"), steps: uid("m-recipe") };

  const amountEls = new Set<HTMLElement>();
  const bump = (): void => { if (!still(props.motion)) for (const el of amountEls) play(el, { transform: ["translateY(-40%)", "none"], opacity: [0, 1] }, { duration: 260, easing: "out" }); };
  const setServ = (n: number): void => { const v = clamp(n, 1, 99); if (v !== untrack(servings)) { setServings(v); queueMicrotask(bump); } };
  const go = (i: number): void => { setStep(i); props.onStep?.(i); };

  const ingredient = (row: () => { i: number; ing: RecipeIngredient }): Element => {
    const scaled = (): { amount: number | undefined; unit: string | undefined } => scaleIngredient(row().ing, factor(), units());
    const qty = h("span", { class: "m-recipe-qty" }, () => { const s = scaled(); const q = s.amount == null ? "" : formatQuantity(s.amount, locale()); return [q, s.unit && q ? ` ${unitOf(s.unit)?.symbol ?? s.unit}` : ""].join(""); }) as HTMLElement;
    amountEls.add(qty);
    return h("li", { class: () => cx("m-recipe-ing", checked().includes(row().i) && "is-done") },
      h(Checkbox, { class: "m-recipe-check", value: live(() => checked().includes(row().i)),
        setValue: (v: boolean | null) => { const i = row().i, cur = untrack(checked); setChecked(v ? [...cur, i] : cur.filter((x) => x !== i)); },
        label: () => h("span", { class: "m-recipe-ing-text" }, qty, " ", h("span", { class: "m-recipe-ing-name" }, () => row().ing.name), () => (row().ing.note ? h("span", { class: "m-recipe-note" }, ` (${row().ing.note})`) : null)) })) as Element;
  };

  const stepRow = (row: () => { i: number; s: RecipeStep }): Element => {
    const i = (): number => row().i, mins = (): number | undefined => row().s.minutes;
    const end = (): number | undefined => timers()[i()];
    const li = h("li", { class: () => cx("m-recipe-step", step() === i() && "is-current", step() > i() && "is-past"), "aria-current": () => (step() === i() ? "step" : null) },
      h(Button, { class: "m-recipe-step-num", variant: "ghost", size: "sm", pressed: () => step() === i(), "aria-label": () => L().step?.(i() + 1) ?? t`Step ${i() + 1}`, onClick: () => go(i()) }, () => String(i() + 1)),
      h("div", { class: "m-recipe-step-body" },
        h("p", { class: "m-recipe-step-text" }, () => row().s.text),
        () => (mins() ? h("div", { class: "m-recipe-timer" },
          () => (end() ? lazyCountdown({ class: "m-recipe-cd", to: end()!, variant: "ring", size: "sm", units: ["minutes", "seconds"], now: props.now, get motion() { return still(props.motion) ? false : undefined; },
            end: () => L().timerDone ?? t`Time is up`, onEnd: () => props.onTimerEnd?.(i()) }) : null),
          h(Button, { size: "sm", variant: () => (end() ? "ghost" : "secondary"), icon: clock,
            onClick: () => { const cur = { ...untrack(timers) }; if (cur[i()]) delete cur[i()]; else { cur[i()] = now() + (mins() ?? 0) * 60000; go(i()); } timers.set(cur); } },
            () => (end() ? L().stopTimer ?? t`Stop timer` : L().startTimer?.(mins()!) ?? t`Start ${fmtMin(mins()!)}`))) : null))) as HTMLElement;
    return li;
  };
  // the current step glides into view
  let lastStep = untrack(step);
  const stepsList = h("ol", { class: "m-recipe-steps", id: ids.steps }, h(For, { each: () => recipe().steps.map((s, i) => ({ i, s, key: i })), key: "key", children: stepRow })) as HTMLElement;
  effect(() => { const s = step(); if (s !== lastStep) { lastStep = s; const el = stepsList.children[s] as HTMLElement | undefined; if (el && !still(props.motion)) untrack(() => play(el, { transform: ["scale(.98)", "none"] }, { duration: 260, easing: "out" })); } });

  const img = (): unknown => { const im = recipe().image; if (!im) return null; const p = typeof im === "string" ? { src: im, alt: "" } : { alt: "", ...im }; return h(Picture, { class: "m-recipe-photo", source: p, fit: "cover" }); };
  return h("article", { class: () => cx("m-recipe", val(props.class)), "aria-labelledby": `${ids.ing}-t` },
    img,
    h("header", { class: "m-recipe-head" },
      h("h2", { class: "m-recipe-title", id: `${ids.ing}-t` }, () => recipe().title),
      () => (recipe().description ? h("p", { class: "m-recipe-desc" }, recipe().description) : null),
      h("div", { class: "m-recipe-meta" },
        () => (recipe().minutes ? h(Badge, { tone: "info" as never }, fmtMin(recipe().minutes!)) : null),
        () => (recipe().tags ?? []).map((tag) => h(Badge, { tone: "neutral" as never, size: "xs" }, tag)),
        () => (val(props.wakeLock) === false ? null : h(WakeLockToggle, { class: "m-recipe-awake", variant: "button", value: live(awake), setValue: (v: boolean) => setAwake(v), hint: false, labels: { label: L().awake ?? t`Keep the screen on while cooking` } })))),
    h("section", { class: "m-recipe-ings", "aria-labelledby": `${ids.ing}-i` },
      h("div", { class: "m-recipe-bar" },
        h("h3", { class: "m-recipe-h", id: `${ids.ing}-i` }, () => L().ingredients ?? t`Ingredients`),
        h("div", { class: "m-recipe-scale", role: "group", "aria-label": () => L().servings?.(servings()) ?? t`${servings()} servings` },
          h(IconButton, { size: "sm", icon: minus, label: () => L().fewer ?? t`Fewer servings`, disabled: () => servings() <= 1, onClick: () => setServ(untrack(servings) - 1) }),
          h("output", { class: "m-recipe-serv", "aria-live": "polite" }, () => L().servings?.(servings()) ?? t`${servings()} servings`),
          h(IconButton, { size: "sm", icon: plus, label: () => L().more ?? t`More servings`, onClick: () => setServ(untrack(servings) + 1) }))),
      () => (val(props.unitSwitch) === false ? null : h(Segmented, { class: "m-recipe-units", size: "sm" as const, "aria-label": L().units ?? t`Units`, value: live(units), onChange: (v: "written" | "metric" | "imperial" | null) => { if (v) { setUnits(v); queueMicrotask(bump); } },
        get options() { return [{ value: "written", label: L().asWritten ?? t`As written` }, { value: "metric", label: L().metric ?? t`Metric` }, { value: "imperial", label: L().imperial ?? t`Imperial` }]; } })),
      h("ul", { class: "m-recipe-list", id: ids.ing }, h(For, { each: () => recipe().ingredients.map((ing, i) => ({ i, ing, key: i })), key: "key", children: ingredient }))),
    h("section", { class: "m-recipe-method", "aria-labelledby": `${ids.ing}-s` },
      h("h3", { class: "m-recipe-h", id: `${ids.ing}-s` }, () => L().steps ?? t`Steps`),
      stepsList)) as Element;
}
