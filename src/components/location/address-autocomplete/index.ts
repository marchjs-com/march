// AddressAutocomplete (march/location): address search on a Combobox. The search is YOUR service (a hook):
// `search(query, { signal })` → suggestions; March ships none. Debounced (Combobox), a stale request is aborted through
// its AbortSignal, the matched text is highlighted (Turkish-aware), recent picks come first while the field is empty.
import "./address-autocomplete.css";
import { signal, computed, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { model, cx, live, type ControlProps, type Option } from "../../../forms/util.ts";
import { fold, matchRanges } from "../../../core/text.ts";
import { Combobox, type ComboboxProps } from "../../forms/combobox/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { history } from "../../../icons/glyphs/history.ts";
import type { IconProp } from "../../../icons/types.ts";

/** One answer of the search service. */
export interface AddressSuggestion {
  /** A stable id (default: title + subtitle + coordinates). @tr Kalıcı kimlik (varsayılan: başlık + alt satır + koordinat). */
  id?: string | number | undefined;
  /** The main line: a place or a street address. @tr Ana satır: bir yer ya da sokak adresi. */
  title: string;
  /** The second line: district, city… @tr İkinci satır: ilçe, il… */
  subtitle?: string | undefined;
  /** Longitude. @tr Boylam. */
  lng?: number | undefined;
  /** Latitude. @tr Enlem. */
  lat?: number | undefined;
  /** Whatever your service returned, kept as it is. @tr Servisinizin döndürdüğü ham veri, olduğu gibi. */
  raw?: unknown;
}
/** The search hook: abort your request when `signal` fires (a newer query replaced it). */
export type AddressSearch = (query: string, opts: { signal: AbortSignal }) => Promise<readonly AddressSuggestion[]> | readonly AddressSuggestion[];
/** How the suggestions enter: a preset, your own keyframes, or off. */
export type AddressMotion = boolean | "none" | MotionPresetName | { frames?: PlayFrames | undefined; duration?: number | undefined; stagger?: number | undefined };

export interface AddressAutocompleteProps extends ControlProps<AddressSuggestion | null> {
  /** Your address service: `(query, { signal }) => Promise<AddressSuggestion[]>` (title, subtitle, lng / lat, raw). @tr Adres servisiniz: `(query, { signal }) => Promise<AddressSuggestion[]>` (title, subtitle, lng / lat, raw). */
  search: AddressSearch;
  /** Wait after the last key before searching, ms (300). @tr Son tuştan sonra aramadan önce bekleme, ms (300). */
  debounce?: number | undefined;
  /** Characters before the service is asked (2). @tr Servis sorulmadan önce gereken karakter sayısı (2). */
  minChars?: number | undefined;
  /** Most suggestions shown (8). @tr Gösterilen en fazla öneri (8). */
  limit?: number | undefined;
  /** Placeholder of the field (default "Search for an address"). @tr Alanın yer tutucusu (varsayılan "Search for an address"). */
  placeholder?: string | undefined;
  /** Recent picks shown while the field is empty: `true` (default, kept in memory), `false` (off) or your own starting list. @tr Alan boşken gösterilen son seçimler: `true` (varsayılan, bellekte tutulur), `false` (kapalı) ya da kendi başlangıç listeniz. */
  recent?: boolean | readonly AddressSuggestion[] | undefined;
  /** Most recent picks kept (5). @tr Tutulan en fazla son seçim (5). */
  recentLimit?: number | undefined;
  /** Marks the typed text inside the suggestions (default true). @tr Önerilerde yazılan metni işaretler (varsayılan true). */
  highlight?: boolean | undefined;
  /** Called with the suggestion when one is picked. @tr Bir öneri seçilince o öneriyle çağrılır. */
  onPick?: ((s: AddressSuggestion) => void) | undefined;
  /** Texts (defaults "Searching…", "Type to search", "No addresses found", "Search failed: …", "Recent", "Search for an address"). @tr Metinler (varsayılanlar "Searching…", "Type to search", "No addresses found", "Search failed: …", "Recent", "Search for an address"). */
  labels?: (NonNullable<ComboboxProps["labels"]> & { recent?: string | undefined; loading?: string | undefined }) | undefined;
  /** The field's leading icon (default a map pin; `false` hides it). @tr Alanın baştaki ikonu (varsayılan harita iğnesi; `false` gizler). */
  icon?: IconProp;
  /** The icon of a recent pick (default a clock with an arrow; `false` hides it). @tr Son seçimin ikonu (varsayılan oklu saat; `false` gizler). */
  recentIcon?: IconProp;
  /** Draws a suggestion row yourself: `(s, { query, recent }) => node`. @tr Bir öneri satırını kendiniz çizin: `(s, { query, recent }) => node`. */
  renderSuggestion?: ((s: AddressSuggestion, ctx: { query: string; recent: boolean }) => unknown) | undefined;
  /** How suggestions enter: "rise" (default, staggered), "fade", "pop", "slide", `{ frames, duration, stagger }` or `false`. @tr Öneriler nasıl girer: "rise" (varsayılan, sırayla), "fade", "pop", "slide", `{ frames, duration, stagger }` ya da `false`. */
  motion?: AddressMotion | undefined;
}

/** The key that tells two suggestions apart. */
export const addressKey = (s: AddressSuggestion): string =>
  s.id != null ? `#${s.id}` : `${s.title}|${s.subtitle ?? ""}|${s.lat ?? ""},${s.lng ?? ""}`;

/** `text` with every hit of `query` in a <mark> (Turkish-aware: "kadi" marks "Kadı" in "Kadıköy"). */
export function highlightText(text: string, query: string): unknown[] {
  const out: unknown[] = [];
  let at = 0;
  for (const [a, b] of matchRanges(text, query)) {
    if (a > at) out.push(text.slice(at, a));
    out.push(h("mark", { class: "m-addr-hit" }, text.slice(a, b)));
    at = b;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

function entrance(m: AddressMotion | undefined): { frames: PlayFrames; duration: number; stagger: number } | null {
  if (m === false || m === "none" || still(m)) return null;
  if (m && typeof m === "object") return { frames: m.frames ?? motionPreset("rise", { y: 6 }), duration: m.duration ?? 260, stagger: m.stagger ?? 28 };
  return { frames: motionPreset(typeof m === "string" ? m : "rise", m === "slide" || m === "rise" || m === undefined || m === true ? { y: 6 } : {}), duration: 260, stagger: 28 };
}

type Row = Option & { s: AddressSuggestion; recent: boolean; i: number };

/**
 * `<AddressAutocomplete bind:value={$place} search={(q, { signal }) => geo.search(q, { signal })} onPick={(s) => map.flyTo(s)} />`
 */
export function AddressAutocomplete(props: AddressAutocompleteProps): Element {
  const [get, set] = model<AddressSuggestion | null>(props, null);
  const query = signal(""), loading = signal(false);
  const seed = Array.isArray(props.recent) ? (props.recent as readonly AddressSuggestion[]) : [];
  const recents = signal<readonly AddressSuggestion[]>(seed);
  const useRecent = (): boolean => props.recent !== false;
  const shownRecents = computed(() => (useRecent() ? recents() : []));
  const minChars = (): number => props.minChars ?? 2;
  let ctrl: AbortController | null = null;
  onCleanup(() => { ctrl?.abort(); ctrl = null; });

  const rows = (list: readonly AddressSuggestion[], recent: boolean): Row[] =>
    list.slice(0, props.limit ?? 8).map((s, i) => ({ value: addressKey(s), label: s.title, hint: s.subtitle, s, recent, i }));
  // the hook Combobox calls (after its debounce): recent picks for a short query, the service for the rest
  const ask = async (text: string): Promise<Row[]> => {
    ctrl?.abort(); ctrl = null;
    const q = text.trim();
    query.set(q);
    if (q.length < minChars()) {
      loading.set(false);
      const f = fold(q);
      return rows(untrack(shownRecents).filter((s) => !f || fold(s.title).includes(f) || fold(s.subtitle).includes(f)), true);
    }
    const c = (ctrl = new AbortController());
    loading.set(true);
    // no service given (a bare component in an editor): nothing to find, no error
    try { return rows(props.search ? await props.search(q, { signal: c.signal }) : [], false); }
    finally { if (ctrl === c) { ctrl = null; loading.set(false); } }
  };

  const remember = (s: AddressSuggestion): void => {
    if (!useRecent()) return;
    const k = addressKey(s);
    recents.set([s, ...untrack(recents).filter((x) => addressKey(x) !== k)].slice(0, props.recentLimit ?? 5));
  };

  const pinGlyph = ownIcon(props.icon, mapPin, null);
  const pin = pinGlyph ? (h("span", { class: "m-addr-icon", "aria-hidden": "true" }, pinGlyph) as Element) : null;
  const row = (o: Row): unknown => {
    const q = untrack(query);
    const el = h("span", { class: cx("m-addr-row", o.recent && "is-recent") },
      o.recent ? h("span", { class: "m-addr-row-icon", "aria-hidden": "true" }, ownIcon(props.recentIcon, history, null)) : h("span", { class: "m-addr-row-icon", "aria-hidden": "true" }, ownIcon(props.icon, mapPin, null)),
      props.renderSuggestion ? props.renderSuggestion(o.s, { query: q, recent: o.recent }) : h("span", { class: "m-addr-text" },
        h("span", { class: "m-addr-title" }, props.highlight === false ? o.s.title : highlightText(o.s.title, q)),
        o.s.subtitle ? h("span", { class: "m-addr-sub" }, props.highlight === false ? o.s.subtitle : highlightText(o.s.subtitle, q)) : null),
      o.recent && o.i === 0 ? h("span", { class: "m-addr-tag" }, props.labels?.recent ?? t`Recent`) : null) as Element;
    const e = entrance(props.motion);
    if (e) play(el, e.frames, { duration: e.duration, delay: o.i * e.stagger, easing: "expo", fill: "backwards" });
    return el;
  };

  const box = h(Combobox, {
    ...(props.id ? { id: props.id } : null),
    name: props.name,
    class: "m-addr-input",
    search: ask,
    debounce: props.debounce ?? 300,
    minChars: live(() => (shownRecents().length ? 0 : minChars())),
    limit: props.limit ?? 8,
    value: live(() => { const v = get(); return v ? addressKey(v) : null; }),
    labelOf: () => untrack(get)?.title ?? "",
    onChange: (k: unknown) => { if (k == null) set(null); },
    onSelect: (o: Option) => {
      const s = (o as Row).s;
      set(s); remember(s); props.onPick?.(s);
      const e = entrance(props.motion);
      if (e && pin) play(pin, [{ transform: "translateY(-6px) scale(1.15)" }, { transform: "none" }], { duration: 420, easing: "back" });
    },
    placeholder: live(() => props.placeholder ?? t`Search for an address`),
    renderOption: (o: Option) => row(o as Row),
    labels: live(() => ({ noResults: t`No addresses found`, ...props.labels })),
    disabled: live(() => !!props.disabled),
    readonly: live(() => !!props.readonly),
    required: live(() => !!props.required),
    invalid: live(() => !!props.invalid),
    describedby: live(() => props.describedby ?? null),
    labelledby: live(() => props.labelledby ?? null),
    "aria-label": live(() => props["aria-label"] ?? props.ariaLabel ?? null),
    ...(props.onFocus ? { onFocus: props.onFocus } : null),
    ...(props.onBlur ? { onBlur: props.onBlur } : null),
  });

  return h("div", {
    class: () => cx("m-addr", !pin && "m-addr-noicon", props.class),
    "aria-busy": () => (loading() ? "true" : null),
    "class:is-loading": loading,
  },
  pin, box,
  () => (loading() ? h(Spinner, { size: "sm", decorative: true, class: "m-addr-spin" }) : null)) as Element;
}
