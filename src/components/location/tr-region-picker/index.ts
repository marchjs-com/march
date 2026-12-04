// TrRegionPicker (march/location): Türkiye's İl → İlçe → Mahalle, three chained Comboboxes. Picking a province resets
// and enables the district, picking a district the neighbourhood. Search is Turkish-aware (Combobox folds İ/ı, case and
// accents; the plate code finds a province too: "06" → Ankara). The 81 provinces are in provinces.ts, the 973
// districts in data.ts (loaded with import() on first use); neighbourhoods are far too many to ship: a hook loads them.
import "./tr-region-picker.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h, lazyChildren } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { model, cx, live, type ControlProps } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { Combobox, type ComboboxProps } from "../../forms/combobox/index.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { provinces, plateOf, plateText } from "./provinces.ts";

export { provinces, plateOf, provinceByPlate, plateText, PROVINCE_NAMES, type Province } from "./provinces.ts";

/** The picked region: province (il), district (ilçe) and neighbourhood (mahalle) names; `null` while not picked. */
export interface TrRegion {
  /** Province name. @tr İl adı. */
  il: string | null;
  /** District name. @tr İlçe adı. */
  ilce: string | null;
  /** Neighbourhood name. @tr Mahalle adı. */
  mahalle: string | null;
}
/** One level of the picker. */
export type TrRegionLevel = "il" | "ilce" | "mahalle";
/** How a level enters when it becomes usable: a preset, your own keyframes and timing, or off. */
export type TrRegionMotion = boolean | "none" | MotionPresetName | { frames?: PlayFrames | undefined; duration?: number | undefined; easing?: string | undefined };
type Names = { il?: unknown; ilce?: unknown; mahalle?: unknown };
type Strings = { il?: string | undefined; ilce?: string | undefined; mahalle?: string | undefined };

export interface TrRegionPickerProps extends ControlProps<TrRegion> {
  /** How many levels: 2 (il, ilçe) or 3 (il, ilçe, mahalle). Default 3 with `loadNeighbourhoods`, else 2. @tr Kaç düzey: 2 (il, ilçe) ya da 3 (il, ilçe, mahalle). Varsayılan `loadNeighbourhoods` verilince 3, yoksa 2. */
  levels?: 2 | 3 | undefined;
  /** Labels of the levels and the texts the lists write (defaults "Province", "District", "Neighbourhood", "Loading…" and Combobox's status texts). @tr Düzeylerin etiketleri ve listelerin yazdığı metinler (varsayılanlar "Province", "District", "Neighbourhood", "Loading…" ve Combobox'un durum metinleri). */
  labels?: (Names & { loading?: string | undefined } & NonNullable<ComboboxProps["labels"]>) | undefined;
  /** Placeholders of the levels (defaults "Choose a province", "Choose a district", "Choose a neighbourhood" / "Type the neighbourhood"). @tr Düzeylerin yer tutucuları (varsayılanlar "Choose a province", "Choose a district", "Choose a neighbourhood" / "Type the neighbourhood"). */
  placeholders?: Strings | undefined;
  /** "row" (side by side, wraps; default), "column" (stacked) or "compact" (one joined field, no visible labels). @tr "row" (yan yana, sığmazsa alta iner; varsayılan), "column" (alt alta) ya da "compact" (tek birleşik alan, görünür etiket yok). */
  layout?: "row" | "column" | "compact" | undefined;
  /** Hides a level until the one before it is picked (it then enters with the motion). Default false: shown, disabled. @tr Bir düzeyi öncekisi seçilene dek gizler (sonra hareketle girer). Varsayılan false: görünür, kapalı. */
  reveal?: boolean | undefined;
  /** Shows each province's plate code beside its name (default true); typing the code finds it either way. @tr Her ilin plaka kodunu adının yanında gösterir (varsayılan true); kodu yazmak her durumda bulur. */
  showPlate?: boolean | undefined;
  /** Loads the districts of a province instead of the built-in list. @tr Yerleşik liste yerine bir ilin ilçelerini yükler. */
  loadDistricts?: ((il: string, plate: number | null) => Promise<readonly string[]> | readonly string[]) | undefined;
  /** Loads the neighbourhoods of a district (your service; none ships). Without it the third level takes typed text. @tr Bir ilçenin mahallelerini yükler (sizin servisiniz; hazır gelmez). Verilmezse üçüncü düzey yazılan metni alır. */
  loadNeighbourhoods?: ((il: string, ilce: string) => Promise<readonly string[]> | readonly string[]) | undefined;
  /** How a level enters when it becomes usable: "rise" (default), "fade", "pop", "slide", `{ frames, duration, easing }` or `false`. @tr Bir düzey kullanılabilir olunca nasıl girer: "rise" (varsayılan), "fade", "pop", "slide", `{ frames, duration, easing }` ya da `false`. */
  motion?: TrRegionMotion | undefined;
  /** Called after a level is picked, with the level and the whole region. @tr Bir düzey seçilince düzeyle ve tüm bölgeyle çağrılır. */
  onPick?: ((level: TrRegionLevel, region: TrRegion) => void) | undefined;
}

const EMPTY: TrRegion = { il: null, ilce: null, mahalle: null };
const sortTr = (list: readonly string[]): string[] => { const c = new Intl.Collator("tr", { sensitivity: "base" }); return [...list].sort((a, b) => c.compare(a, b)); };

const districtCache = new Map<number, Promise<readonly string[]>>();
/** The districts (ilçe) of a province, Turkish alphabetical order; [] for an unknown province. Loads data.ts once. @tr Bir ilin ilçeleri, Türkçe abece sırasıyla; bilinmeyen ilde []. data.ts'i bir kez yükler. */
export function districtsOf(il: string | null | undefined): Promise<readonly string[]> {
  const plate = plateOf(il);
  if (!plate) return Promise.resolve([]);
  let p = districtCache.get(plate);
  if (!p) { p = import("./data.ts").then((m) => sortTr((m.DISTRICTS[plate - 1] ?? "").split(","))); districtCache.set(plate, p); }
  return p;
}

/** The keyframes and timing of a level's entrance, or null when nothing moves. */
function entrance(m: TrRegionMotion | undefined): { frames: PlayFrames; duration: number; easing: string } | null {
  if (m === false || m === "none" || still(m)) return null;
  if (m && typeof m === "object") return { frames: m.frames ?? motionPreset("rise"), duration: m.duration ?? 340, easing: m.easing ?? "expo" };
  if (typeof m === "string" && m !== "rise") return { frames: motionPreset(m), duration: 300, easing: "expo" };
  // rise (default): a short lift that also lifts the dimmed look of the disabled field
  return { frames: [{ opacity: 0.35, transform: "translateY(8px) scale(.985)" }, { opacity: 1, transform: "none" }], duration: 380, easing: "expo" };
}

/**
 * `<TrRegionPicker bind:value={$region} />` → `{ il: "İzmir", ilce: "Konak", mahalle: null }`.
 * `<TrRegionPicker bind:value={$r} levels={3} loadNeighbourhoods={(il, ilce) => api.mahalle(il, ilce)} layout="compact" />`
 */
export function TrRegionPicker(props: TrRegionPickerProps): Element {
  const [get, set] = model<TrRegion>(props, EMPTY);
  const cur = (): TrRegion => ({ ...EMPTY, ...(get() ?? EMPTY) });
  const levels = (): 2 | 3 => props.levels ?? (props.loadNeighbourhoods ? 3 : 2);
  const districts = signal<readonly string[]>([]), neighbourhoods = signal<readonly string[]>([]);
  const loadingD = signal(false), loadingN = signal(false);
  let alive = true;
  onCleanup(() => { alive = false; });

  // ilçe list follows the province (a stale answer for an earlier province is dropped)
  let dReq = 0;
  effect(() => {
    const il = cur().il, id = ++dReq;
    untrack(() => {
      districts.set([]);
      if (!il) { loadingD.set(false); return; }
      loadingD.set(true);
      const p = props.loadDistricts ? Promise.resolve(props.loadDistricts(il, plateOf(il))).then(sortTr) : districtsOf(il);
      p.then((list) => { if (alive && id === dReq) districts.set(list); }, () => {}).finally(() => { if (alive && id === dReq) loadingD.set(false); });
    });
  });
  // mahalle list follows the district (only with a loader and three levels)
  let nReq = 0;
  effect(() => {
    const { il, ilce } = cur(), id = ++nReq;
    const load = props.loadNeighbourhoods;
    untrack(() => {
      neighbourhoods.set([]);
      if (!il || !ilce || !load || levels() < 3) { loadingN.set(false); return; }
      loadingN.set(true);
      Promise.resolve(load(il, ilce)).then((list) => { if (alive && id === nReq) neighbourhoods.set(sortTr(list)); }, () => {})
        .finally(() => { if (alive && id === nReq) loadingN.set(false); });
    });
  });

  const pick = (level: TrRegionLevel, v: unknown): void => {
    const s = v == null || v === "" ? null : String(v), c = untrack(cur);
    if (c[level] === s) return;
    const next: TrRegion = level === "il" ? { il: s, ilce: null, mahalle: null } : level === "ilce" ? { ...c, ilce: s, mahalle: null } : { ...c, mahalle: s };
    set(next);
    props.onPick?.(level, next);
  };

  const lb = (): NonNullable<TrRegionPickerProps["labels"]> => props.labels ?? {};
  const label = (lv: TrRegionLevel): unknown => lb()[lv] ?? (lv === "il" ? t`Province` : lv === "ilce" ? t`District` : t`Neighbourhood`);
  const loadingText = (): string => lb().loading ?? t`Loading…`;
  const placeholder = (lv: TrRegionLevel): string => props.placeholders?.[lv]
    ?? (lv === "il" ? t`Choose a province` : lv === "ilce" ? t`Choose a district` : props.loadNeighbourhoods ? t`Choose a neighbourhood` : t`Type the neighbourhood`);
  const open = (lv: TrRegionLevel): boolean => lv === "il" || (lv === "ilce" ? !!cur().il : !!cur().ilce);
  const busy = (lv: TrRegionLevel): boolean => (lv === "ilce" ? loadingD() : lv === "mahalle" ? loadingN() : false);
  const compact = (): boolean => props.layout === "compact";

  const ilOptions = provinces().map((p) => ({ value: p.name, label: p.name, hint: plateText(p.plate) }));
  const control = (lv: TrRegionLevel, id: string | undefined): unknown => {
    const free = lv === "mahalle" && !props.loadNeighbourhoods;
    return h(Combobox, {
      ...(id ? { id } : null),
      name: props.name ? `${props.name}.${lv}` : undefined,
      class: `m-trrp-input m-trrp-${lv}-input`,
      value: live(() => cur()[lv]),
      onChange: (v: unknown) => pick(lv, v),
      options: live(() => (lv === "il" ? ilOptions : lv === "ilce" ? districts() : neighbourhoods())),
      limit: 100,
      placeholder: live(() => (busy(lv) ? loadingText() : placeholder(lv))),
      disabled: live(() => !!props.disabled || !open(lv) || busy(lv)),
      readonly: live(() => !!props.readonly),
      required: live(() => !!props.required),
      invalid: live(() => !!props.invalid),
      // compact: no visible label, the level's name; otherwise the Field's <label> names the input
      "aria-label": live(() => (compact() ? String(label(lv)) : null)),
      labels: live(() => props.labels),
      allowCustom: free,
      // free text (no neighbourhood list): what is typed counts when the field is left, not only on Enter
      onBlur: (e: FocusEvent) => { if (free) pick(lv, (e.target as HTMLInputElement).value.trim()); props.onBlur?.(e); },
      ...(props.onFocus ? { onFocus: props.onFocus } : null),
      ...(lv === "il" && props.showPlate === false ? { renderOption: (o: { label: string }) => o.label } : null),
    });
  };

  const base = props.id ?? undefined;
  const level = (lv: TrRegionLevel): Element => {
    const id = base ? `${base}-${lv}` : undefined;
    const el = h("div", {
      class: cx("m-trrp-level", `m-trrp-${lv}`), "data-level": lv,
      "class:is-off": () => !open(lv), "aria-busy": () => (busy(lv) ? "true" : null),
      hidden: () => !!props.reveal && !open(lv),
    }, compact()
      ? control(lv, id)
      : h(Field, { label: () => label(lv), required: live(() => !!props.required), ...(id ? { id } : null), compact: true }, lazyChildren(() => control(lv, undefined)))) as Element;
    // the level enters when it becomes usable (not on the first render)
    let was: boolean | null = null;
    effect(() => {
      const on = open(lv) && !busy(lv);
      if (was === false && on) {
        const e = entrance(props.motion);
        if (e) play(el, e.frames, { duration: e.duration, easing: e.easing, fill: "backwards" });
      }
      was = on;
    });
    return el;
  };

  return h("div", {
    class: () => cx("m-trrp", `m-trrp-${props.layout ?? "row"}`, `m-trrp-levels-${levels()}`, props.class),
    role: "group", "aria-label": () => props["aria-label"] ?? props.ariaLabel ?? (compact() ? t`Region` : null),
    "class:m-disabled": () => !!props.disabled,
  },
  level("il"), level("ilce"), () => (levels() === 3 ? level("mahalle") : null)) as Element;
}
