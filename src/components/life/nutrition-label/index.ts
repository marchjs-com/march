// NutritionLabel (march/life): what a portion holds. Three looks: "label" (the boxed facts panel with thick rules,
// amounts and the share of the daily reference on the right), "traffic" (front-of-pack circles: energy, fat,
// saturates, sugars and salt, each low / medium / high in green, amber or red, said in words too) and "bars" (each
// nutrient a Progress bar filling to its share of the reference intake). Per serving or per 100 g (Segmented, when the
// serving's grams are known); EU reference intakes or US daily values. Bars fill and numbers settle on change.
//
// READ prop nutrients, serving, servingGrams, servings, per (bind), variant, reference, extra, labels, motion
// STATE per (local when not bound)
// DERIVE amounts for the basis, share of the reference, the traffic level of each
// COMPOSE Progress (bars), Segmented (per serving / per 100 g)
// ANIMATE bars fill (Progress), rows fade in on change (play)
// FORMAT number, percent
// TRANSLATE every text
import "./nutrition-label.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** The nutrients of one serving: energy in kcal, the rest in grams (salt; sodium in mg for the US look). @tr Bir porsiyonun besinleri: enerji kcal, diğerleri gram (tuz; ABD görünümü için sodyum mg). */
export interface Nutrients {
  energy: number;
  fat?: number | undefined;
  saturates?: number | undefined;
  carbs?: number | undefined;
  sugars?: number | undefined;
  fiber?: number | undefined;
  protein?: number | undefined;
  salt?: number | undefined;
}
/** A further row (vitamins, minerals): its own amount, unit and reference. @tr Ek bir satır (vitaminler, mineraller): kendi miktarı, birimi ve referansı. */
export interface ExtraNutrient { label: string; amount: number; unit: string; reference?: number | undefined }
/** low / medium / high, as front-of-pack labels colour them. @tr Ön yüz etiketlerinin renklendirdiği düşük / orta / yüksek. */
export type NutrientLevel = "low" | "medium" | "high";

/** Reference intakes for an adult: EU (Regulation 1169/2011) and US daily values. @tr Bir yetişkin için referans alımlar: AB (1169/2011 tüzüğü) ve ABD günlük değerleri. */
export const NUTRIENT_REFERENCES: Record<"eu" | "us", Record<keyof Nutrients, number>> = {
  eu: { energy: 2000, fat: 70, saturates: 20, carbs: 260, sugars: 90, fiber: 25, protein: 50, salt: 6 },
  us: { energy: 2000, fat: 78, saturates: 20, carbs: 275, sugars: 50, fiber: 28, protein: 50, salt: 5.75 },
};
// front-of-pack limits per 100 g (low up to the first, high above the second); energy has no colour of its own
const LIMITS: Partial<Record<keyof Nutrients, [number, number]>> = { fat: [3, 17.5], saturates: [1.5, 5], sugars: [5, 22.5], salt: [0.3, 1.5] };

/** The front-of-pack level of a nutrient per 100 g. @tr Bir besinin 100 g başına ön yüz düzeyi. */
export function nutrientLevel(key: keyof Nutrients, per100g: number): NutrientLevel | null {
  const l = LIMITS[key];
  if (!l) return null;
  return per100g <= l[0] ? "low" : per100g > l[1] ? "high" : "medium";
}

/** Own texts. @tr Kendi metinler. */
export interface NutritionLabelLabels {
  title?: string | undefined;
  perServing?: string | undefined;
  per100?: string | undefined;
  serving?: ((size: string) => string) | undefined;
  servings?: ((n: number) => string) | undefined;
  energy?: string | undefined;
  fat?: string | undefined;
  saturates?: string | undefined;
  carbs?: string | undefined;
  sugars?: string | undefined;
  fiber?: string | undefined;
  protein?: string | undefined;
  salt?: string | undefined;
  reference?: string | undefined;
  low?: string | undefined;
  medium?: string | undefined;
  high?: string | undefined;
  footnote?: string | undefined;
}

export interface NutritionLabelProps {
  /** One serving's nutrients. @tr Bir porsiyonun besinleri. */
  nutrients: MaybeFn<Nutrients>;
  /** The serving as text ("1 bowl (250 g)"). @tr Metin olarak porsiyon ("1 kase (250 g)"). */
  serving?: MaybeFn<string | undefined>;
  /** Grams in a serving: enables per 100 g and the traffic colours by weight. @tr Bir porsiyondaki gram: 100 g başına görünümü ve ağırlığa göre trafik renklerini açar. */
  servingGrams?: MaybeFn<number | undefined>;
  /** Servings in the package. @tr Paketteki porsiyon sayısı. */
  servings?: MaybeFn<number | undefined>;
  /** "serving" (default) or "100g"; `bind:per`. @tr "serving" (varsayılan) ya da "100g"; `bind:per`. */
  per?: MaybeFn<"serving" | "100g" | undefined>;
  /** Writes the basis back (`bind:per`). @tr Temeli geri yazar (`bind:per`). */
  setPer?: ((v: "serving" | "100g") => void) | undefined;
  /** "label" (default), "traffic" or "bars". @tr "label" (varsayılan), "traffic" ya da "bars". */
  variant?: MaybeFn<"label" | "traffic" | "bars" | undefined>;
  /** "eu" (default: reference intakes) or "us" (daily values). @tr "eu" (varsayılan: referans alımlar) ya da "us" (günlük değerler). */
  reference?: MaybeFn<"eu" | "us" | undefined>;
  /** Further rows (vitamins, minerals). @tr Ek satırlar (vitaminler, mineraller). */
  extra?: MaybeFn<readonly ExtraNutrient[] | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: NutritionLabelLabels | undefined;
  /** false / "none": bars stand at their value, rows do not fade (reduced motion does the same). @tr false / "none": çubuklar değerinde durur, satırlar solmaz (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

type Key = keyof Nutrients;
const ROWS: { key: Key; sub?: boolean }[] = [{ key: "energy" }, { key: "fat" }, { key: "saturates", sub: true }, { key: "carbs" }, { key: "sugars", sub: true }, { key: "fiber" }, { key: "protein" }, { key: "salt" }];

/** `<NutritionLabel nutrients={{ energy: 320, fat: 12, … }} serving="1 bowl (250 g)" servingGrams={250} />` */
export function NutritionLabel(props: NutritionLabelProps): Element {
  const L = (): NutritionLabelLabels => props.labels ?? {};
  const [per, setPer] = model<"serving" | "100g">(props, "serving", "per");
  const grams = (): number | undefined => val(props.servingGrams);
  const basis = (): "serving" | "100g" => (per() === "100g" && grams() ? "100g" : "serving");
  const k = (): number => (basis() === "100g" ? 100 / (grams() ?? 100) : 1);
  const ref = (): Record<Key, number> => NUTRIENT_REFERENCES[val(props.reference) ?? "eu"];
  const n = computed(() => val(props.nutrients));
  const amount = (key: Key): number | undefined => { const v = n()[key]; return v == null ? undefined : v * k(); };
  const nf = computed(() => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }));
  const pf = computed(() => new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }));
  const name = (key: Key): string => {
    const own = L()[key];
    if (own) return own;
    switch (key) {
      case "energy": return t`Energy`;
      case "fat": return t`Fat`;
      case "saturates": return t`of which saturates`;
      case "carbs": return t`Carbohydrate`;
      case "sugars": return t`of which sugars`;
      case "fiber": return t`Fibre`;
      case "protein": return t`Protein`;
      default: return t`Salt`;
    }
  };
  const shown = (key: Key): string => { const v = amount(key); return v == null ? "" : key === "energy" ? `${nf().format(v)} kcal` : `${nf().format(v)} g`; };
  const share = (key: Key): number => { const v = n()[key]; return v == null ? 0 : v / (ref()[key] || 1); };
  const level = (key: Key): NutrientLevel | null => { const g = grams(), v = n()[key]; if (v == null) return null; return nutrientLevel(key, g ? (v * 100) / g : v); };
  const levelText = (l: NutrientLevel): string => (l === "low" ? L().low ?? t`Low` : l === "high" ? L().high ?? t`High` : L().medium ?? t`Medium`);
  const present = (): typeof ROWS => ROWS.filter((r) => n()[r.key] != null);
  const titleId = uid("m-nutri");

  const head = (): unknown => h("div", { class: "m-nutri-head" },
    h("h3", { class: "m-nutri-title", id: titleId }, () => L().title ?? t`Nutrition facts`),
    () => (val(props.servings) ? h("p", { class: "m-nutri-servings" }, () => L().servings?.(val(props.servings)!) ?? t`${val(props.servings)!} servings per pack`) : null),
    () => (val(props.serving) ? h("p", { class: "m-nutri-size" }, () => L().serving?.(val(props.serving)!) ?? t`Serving size ${val(props.serving)!}`) : null),
    () => (grams() ? h(Segmented, { class: "m-nutri-per", size: "sm" as const, "aria-label": t`Amounts per`, value: live(per), onChange: (v: "serving" | "100g" | null) => { if (v) setPer(v); },
      get options() { return [{ value: "serving", label: L().perServing ?? t`Per serving` }, { value: "100g", label: L().per100 ?? t`Per 100 g` }]; } }) : null));

  const labelLook = (): unknown => h("div", { class: "m-nutri-table", role: "table", "aria-labelledby": titleId },
    h("div", { class: "m-nutri-row is-headrow", role: "row" }, h("span", { role: "columnheader" }, () => (basis() === "100g" ? L().per100 ?? t`Per 100 g` : L().perServing ?? t`Per serving`)),
      h("span", { role: "columnheader", class: "m-nutri-pct" }, () => (basis() === "serving" ? L().reference ?? t`% RI*` : ""))),
    () => present().map((r) => h("div", { class: cx("m-nutri-row", r.sub && "is-sub", r.key === "energy" && "is-energy"), role: "row" },
      h("span", { role: "rowheader" }, h("b", { class: "m-nutri-name" }, () => name(r.key)), " ", h("span", { class: "m-nutri-amount" }, () => shown(r.key))),
      h("span", { role: "cell", class: "m-nutri-pct" }, () => (basis() === "serving" ? pf().format(share(r.key)) : "")))),
    () => (val(props.extra) ?? []).map((x) => h("div", { class: "m-nutri-row is-extra", role: "row" },
      h("span", { role: "rowheader" }, h("b", { class: "m-nutri-name" }, x.label), " ", h("span", { class: "m-nutri-amount" }, () => `${nf().format(x.amount * k())} ${x.unit}`)),
      h("span", { role: "cell", class: "m-nutri-pct" }, () => (x.reference && basis() === "serving" ? pf().format(x.amount / x.reference) : "")))));

  const trafficLook = (): unknown => h("ul", { class: "m-nutri-traffic", "aria-labelledby": titleId },
    () => (["energy", "fat", "saturates", "sugars", "salt"] as Key[]).filter((key) => n()[key] != null).map((key) => {
      const l = level(key);
      return h("li", { class: cx("m-nutri-light", l && `is-${l}`) },
        h("span", { class: "m-nutri-light-name" }, () => (key === "saturates" ? L().saturates ?? t`Saturates` : key === "sugars" ? L().sugars ?? t`Sugars` : name(key))),
        h("span", { class: "m-nutri-light-value" }, () => shown(key)),
        () => (l ? h("span", { class: "m-nutri-light-level" }, levelText(l)) : null),
        h("span", { class: "m-nutri-light-pct" }, () => pf().format(share(key))));
    }));

  const barsLook = (): unknown => h("ul", { class: "m-nutri-bars", "aria-labelledby": titleId },
    () => present().map((r) => h("li", { class: cx("m-nutri-bar", r.sub && "is-sub") },
      h(Progress, { size: "sm", value: () => Math.min(1, share(r.key)) * 100, max: 100, smooth: !still(props.motion), tone: () => (share(r.key) > 0.3 ? "warn" : "primary"),
        label: () => `${name(r.key)} · ${shown(r.key)}`, showValue: (p: number) => pf().format(p / 100) }))));

  const root = h("section", { class: () => cx("m-nutri", `is-${val(props.variant) ?? "label"}`, val(props.class)), "aria-labelledby": titleId },
    head,
    () => { const v = val(props.variant) ?? "label"; return v === "traffic" ? trafficLook() : v === "bars" ? barsLook() : labelLook(); },
    h("p", { class: "m-nutri-foot" }, () => L().footnote ?? (val(props.reference) === "us" ? t`* Percent daily values are based on a 2,000 calorie diet.` : t`* Reference intake of an average adult (8400 kJ / 2000 kcal).`))) as HTMLElement;
  // numbers settle with a short fade when the basis or the data changes
  let first = true;
  effect(() => { per(); n(); if (first) { first = false; return; } if (!still(props.motion)) untrack(() => queueMicrotask(() => { for (const el of root.querySelectorAll(".m-nutri-amount, .m-nutri-light-value")) play(el, { opacity: [0.2, 1] }, { duration: 220 }); })); });
  return root;
}
