// EmojiPicker (march/entry): the full emoji keyboard. A search (English and Turkish names and keywords, through the
// search hub: typo tolerant, Turkish İ/ı folded), category buttons that follow the scroll (scroll-spy, a gliding
// marker), a skin tone picker, recently used emoji (remembered; your own store, or none), arrow-key grid navigation
// with one Tab stop, and a preview of the emoji under the pointer or the focus. The dataset (Unicode emoji-test +
// CLDR en / tr annotations, Unicode License v3) is its own module, loaded when the picker first shows; each category
// draws its cells when it nears the view. ReactionPicker's "+" (onMore) opens it in apps and demos.
import "./emoji-picker.css";
import { signal, computed, effect, untrack, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, clamp, setStyle, isRtl, onVisible, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { icon } from "../../../ui/util.ts";
import { rank, fold } from "../../../ui/fold.ts";
import { roving } from "../../../ui/focus.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { persisted } from "../../../managers/storage/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { slidingIndicator } from "../../../motion/engine/indicator.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { parseEmoji, withTone, EMOJI_GROUPS, type Emoji, type EmojiData, type EmojiGroup, type EmojiSource } from "./emoji.ts";
import tr from "./tr.ts";

messages("tr", tr);

export * from "./emoji.ts";

/** A section of the grid: the recently used ones, a category, or the search results. */
export type EmojiSection = EmojiGroup | "recent" | "search";
/** What onPick tells besides the emoji itself. */
export interface EmojiPick { emoji: Emoji; base: string; tone: number; name: string }

/** The texts EmojiPicker writes itself; every one is optional (default: the built-in text, translated). */
export interface EmojiPickerLabels {
  picker?: string; search?: string; placeholder?: string; categories?: string; skinTone?: string; loading?: string;
  noResults?: string; results?: string; tones?: readonly string[]; groups?: Partial<Record<EmojiSection, string>>;
}

export interface EmojiPickerProps {
  /** Called with the chosen emoji (skin tone applied) and its data. @tr Seçilen emojiyle (ten rengi uygulanmış) ve verisiyle çağrılır. */
  onPick?: Handler<[emoji: string, info: EmojiPick]> | undefined;
  /** Skin tone 0 (default yellow) … 5 (dark): a signal, a value or an accessor. @tr Ten rengi 0 (varsayılan sarı) … 5 (koyu): sinyal, değer ya da erişimci. */
  skinTone?: Signal<number> | MaybeFn<number | undefined>;
  /** Called when the skin tone is chosen. @tr Ten rengi seçilince çağrılır. */
  onSkinToneChange?: Handler<[tone: number]> | undefined;
  /** The skin tone picker (default true). @tr Ten rengi seçici (varsayılan true). */
  skinTones?: boolean | undefined;
  /** Recently used emoji kept and shown first (default 24; 0: none). @tr Saklanan ve önce gösterilen son kullanılan emoji sayısı (varsayılan 24; 0: yok). */
  recent?: number | undefined;
  /** Your own store of recently used emoji (a signal of emoji); default: remembered under `storageKey`. @tr Son kullanılan emojilerin kendi deposu (emoji sinyali); varsayılan: `storageKey` altında hatırlanır. */
  recents?: Signal<string[]> | undefined;
  /** Where recent emoji and the skin tone are remembered (default "emoji"); false: only while the page is open. @tr Son emojilerin ve ten renginin hatırlandığı anahtar (varsayılan "emoji"); false: yalnız sayfa açıkken. */
  storageKey?: string | false | undefined;
  /** The category buttons: true (default), false, or the categories to offer (in that order). @tr Kategori düğmeleri: true (varsayılan), false ya da sunulacak kategoriler (o sırayla). */
  categories?: boolean | readonly EmojiGroup[] | undefined;
  /** Own icons of the category buttons (an emoji, an icon of march/icons or a node). @tr Kategori düğmelerinin kendi ikonları (bir emoji, march/icons ikonu ya da düğüm). */
  categoryIcons?: Partial<Record<EmojiSection, unknown>> | undefined;
  /** The search field (default true). @tr Arama alanı (varsayılan true). */
  search?: boolean | undefined;
  /** Placeholder of the search field (default "Search emoji"). @tr Arama alanının yer tutucusu (varsayılan "Search emoji"). */
  placeholder?: MaybeFn<string | undefined>;
  /** Emoji per row (default 8). @tr Satır başına emoji (varsayılan 8). */
  columns?: number | undefined;
  /** Newest emoji version shown (default 15.1; older systems lack newer emoji). @tr Gösterilen en yeni emoji sürümü (varsayılan 15.1; eski sistemlerde yeni emojiler yoktur). */
  version?: number | undefined;
  /** Your own dataset: `() => import("./my-emoji.ts")` giving `{ EMOJI_LINES }` in the same format. @tr Kendi veri kümen: aynı biçimde `{ EMOJI_LINES }` veren `() => import("./my-emoji.ts")`. */
  load?: (() => Promise<EmojiSource>) | undefined;
  /** The preview of the emoji under the pointer or the focus (default true). @tr İmlecin ya da odağın altındaki emojinin önizlemesi (varsayılan true). */
  preview?: boolean | undefined;
  /** Animations (appear, the picked emoji, the category marker): true (default) or false. @tr Animasyonlar (beliriş, seçilen emoji, kategori işareti): true (varsayılan) ya da false. */
  motion?: boolean | "none" | undefined;
  /** Focus the search when it appears. @tr Belirince aramaya odaklan. */
  autoFocus?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: EmojiPickerLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const ICONS: Record<EmojiSection, string> = {
  recent: "🕘", search: "🔍", smileys: "😀", people: "👋", animals: "🐻", food: "🍔", travel: "✈️", activities: "⚽", objects: "💡", symbols: "🔣", flags: "🏁",
};
const GROUP_NAMES: Record<EmojiSection, () => string> = {
  recent: () => t`Recently used`, search: () => t`Search results`, smileys: () => t`Smileys & emotion`, people: () => t`People & body`,
  animals: () => t`Animals & nature`, food: () => t`Food & drink`, travel: () => t`Travel & places`, activities: () => t`Activities`,
  objects: () => t`Objects`, symbols: () => t`Symbols`, flags: () => t`Flags`,
};
const TONE_NAMES = (): string[] => [t`Default skin tone`, t`Light skin tone`, t`Medium-light skin tone`, t`Medium skin tone`, t`Medium-dark skin tone`, t`Dark skin tone`];
const HAND: Pick<Emoji, "char" | "tones"> = { char: "✋", tones: [0] };

// what the search ranks an emoji by, folded once (Turkish letters, accents): every later fold is ASCII lower case only
const keys = [new WeakMap<Emoji, { title: string; keywords: string }>(), new WeakMap<Emoji, { title: string; keywords: string }>()];
const keysOf = (tr: boolean) => (e: Emoji): { title: string; keywords: string } => {
  const m = keys[tr ? 1 : 0] as WeakMap<Emoji, { title: string; keywords: string }>;
  let k = m.get(e);
  if (!k) { k = { title: fold(tr ? e.trName || e.name : e.name), keywords: fold(`${tr ? e.name : e.trName} ${e.keywords} ${e.trKeywords}`) }; m.set(e, k); }
  return k;
};

// the default dataset: loaded and parsed once for the page (every picker shares it)
const cache = new WeakMap<() => Promise<EmojiSource>, Promise<EmojiData>>();
const defaultLoad = (): Promise<EmojiSource> => import("./data.ts");
function dataset(load: () => Promise<EmojiSource>): Promise<EmojiData> {
  let p = cache.get(load);
  if (!p) { p = load().then((m) => parseEmoji(m.EMOJI_LINES)); cache.set(load, p); }
  return p;
}

/** `<EmojiPicker onPick={(e) => insert(e)} />` */
export function EmojiPicker(props: EmojiPickerProps): Element {
  const L = (): EmojiPickerLabels => props.labels ?? {};
  const cols = Math.max(4, Math.round(props.columns ?? 8));
  const keep = props.recent ?? 24;
  const store = <T>(name: string, initial: T): Signal<T> => (props.storageKey === false ? signal<T>(initial) : persisted<T>(`${props.storageKey ?? "emoji"}.${name}`, initial));
  const recents = props.recents ?? store<string[]>("recent", []);
  const ownTone = store<number>("tone", 0);
  const tone = (): number => { const v = props.skinTone as unknown; const x = v === undefined ? ownTone() : typeof v === "function" ? (v as () => unknown)() : v; return typeof x === "number" ? clamp(x, 0, 5) : 0; };
  const setTone = (n: number): void => { const v = props.skinTone as { set?: (x: number) => void } | undefined; if (typeof v?.set === "function") v.set(n); else if (props.skinTone === undefined) ownTone.set(n); props.onSkinToneChange?.(n); };
  const moving = (): boolean => !still(props.motion);
  const isTr = (): boolean => locale().toLowerCase().startsWith("tr");
  const nameOf = (e: Emoji): string => (isTr() ? e.trName || e.name : e.name);

  // ------------------------------------------------------------------ data
  const data = signal<EmojiData | null>(null), failed = signal(false);
  dataset(props.load ?? defaultLoad).then((d) => data.set(d), () => failed.set(true));
  const maxVersion = props.version ?? 15.1;
  const groupIds = (): readonly EmojiGroup[] => (Array.isArray(props.categories) ? props.categories : EMOJI_GROUPS);
  const fits = (e: Emoji): boolean => e.version <= maxVersion;
  const q = signal("");
  /** The sections shown: recent + the categories, or the search results alone. */
  const sections = computed((): { id: EmojiSection; emoji: readonly Emoji[] }[] => {
    const d = data();
    if (!d) return [];
    const needle = q().trim();
    if (needle) {
      const all = d.groups.filter((g) => groupIds().includes(g.id)).flatMap((g) => g.emoji.filter(fits));
      const hits = rank(needle, all, keysOf(isTr()));
      return [{ id: "search", emoji: hits.map((r) => r.item) }];
    }
    const out: { id: EmojiSection; emoji: readonly Emoji[] }[] = [];
    if (keep > 0) { const r = recents().slice(0, keep).map((c) => d.byChar.get(c)).filter((e): e is Emoji => !!e); if (r.length) out.push({ id: "recent", emoji: r }); }
    for (const id of groupIds()) { const g = d.groups.find((x) => x.id === id); if (g) out.push({ id, emoji: g.emoji.filter(fits) }); }
    return out;
  });

  // ------------------------------------------------------------------ state of the view
  const active = signal<EmojiSection | null>(null);
  const hovered = signal<Emoji | null>(null);
  const toneOpen = signal(false);
  let body!: HTMLElement, root!: HTMLElement;
  const shown = new Map<EmojiSection, Signal<boolean>>();
  const shownOf = (id: EmojiSection, first = false): Signal<boolean> => { let s = shown.get(id); if (!s) { s = signal(first); shown.set(id, s); } return s; };
  let current: string | null = null, stop: HTMLElement | null = null; // the emoji (and its cell) holding the grid's one Tab stop

  const pick = (e: Emoji, cell?: HTMLElement): void => {
    const tn = e.tones ? tone() : 0, ch = withTone(e, tn);
    if (keep > 0) recents.set([e.char, ...untrack(recents).filter((x) => x !== e.char)].slice(0, keep));
    if (cell && moving()) play(cell, [{ transform: "scale(1.45)" }, { transform: "scale(1)" }], { duration: 360, easing: "back" });
    props.onPick?.(ch, { emoji: e, base: e.char, tone: tn, name: nameOf(e) });
  };

  // ------------------------------------------------------------------ the grid
  const cellOf = (e: Emoji): Element => h("button", {
    type: "button", class: "m-emo-e", "data-c": e.char, tabindex: e.char === current ? "0" : "-1",
    "aria-label": () => nameOf(e) || e.char, onClick: (ev: MouseEvent) => pick(e, ev.currentTarget as HTMLElement),
  }, e.tones ? () => withTone(e, tone()) : e.char);
  const sectionOf = (s: { id: EmojiSection; emoji: readonly Emoji[] }, i: number): Element => {
    // the first two sections and the search results draw at once; the others when they near the view
    const on = shownOf(s.id, i < 2 || s.id === "search");
    if ((i < 2 || s.id === "search") && !on.peek()) on.set(true);
    const head = `m-emo-h-${s.id}`;
    const grid = h("div", { class: "m-emo-grid", role: "group", "aria-labelledby": head, ref: (el: HTMLElement) => setStyle(el, { "--m-emo-rows": Math.ceil(s.emoji.length / cols) }) },
      () => (on() ? s.emoji.map(cellOf) : null)) as HTMLElement;
    if (!on.peek()) onVisible(grid, () => on.set(true), { rootMargin: "200px 0px" });
    return h("section", { class: "m-emo-sec", "data-s": s.id },
      h(SectionLabel, { as: "h3", size: "sm", id: head, class: "m-emo-head" }, () => L().groups?.[s.id] ?? GROUP_NAMES[s.id]()),
      grid);
  };
  const ensureShown = (id: EmojiSection): void => { shownOf(id).set(true); };
  const focusCell = (c: HTMLElement | null | undefined): void => {
    if (!c) return;
    // the cell that held the stop gives it up (the first time: whichever was drawn with it)
    const olds = stop?.isConnected ? [stop] : cells(body).filter((b) => b.getAttribute("tabindex") === "0");
    for (const b of olds) if (b !== c) b.setAttribute("tabindex", "-1");
    c.setAttribute("tabindex", "0");
    stop = c;
    current = c.getAttribute("data-c");
    c.focus();
  };
  const grids = (): HTMLElement[] => [...body.querySelectorAll<HTMLElement>(".m-emo-grid")];
  const cells = (g: Element): HTMLElement[] => [...g.querySelectorAll<HTMLElement>(".m-emo-e")];
  /** Arrow keys over the sections as one grid: inside a section the shared cursor; at an edge the next / previous section. */
  const onGridKey = (e: KeyboardEvent): void => {
    const cell = (e.target as Element).closest?.(".m-emo-e") as HTMLElement | null;
    if (!cell) return;
    const grid = cell.parentElement as HTMLElement, list = cells(grid), i = list.indexOf(cell), all = grids(), gi = all.indexOf(grid);
    const rtl = isRtl(root), fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
    const lastRow = Math.floor((list.length - 1) / cols), row = Math.floor(i / cols), col = i % cols;
    const other = (k: number): HTMLElement[] => {
      const g = all[gi + k];
      if (!g) return [];
      const id = g.parentElement?.getAttribute("data-s") as EmojiSection | null;
      if (id) ensureShown(id);
      return cells(g);
    };
    let to: HTMLElement | undefined;
    if (e.key === "ArrowDown" && row === lastRow) { const n = other(1); to = n[Math.min(col, n.length - 1)]; }
    else if (e.key === "ArrowUp" && row === 0) { const p = other(-1); to = p[Math.min(Math.floor((p.length - 1) / cols) * cols + col, p.length - 1)]; }
    else if (e.key === fwd && i === list.length - 1) to = other(1)[0];
    else if (e.key === back && i === 0) to = other(-1).at(-1);
    else {
      const j = moveCursor({ key: e.key, index: i, count: list.length, columns: cols, ctrl: e.ctrlKey || e.metaKey, rtl });
      if (j == null) return;
      to = list[j];
    }
    e.preventDefault();
    if (to) { focusCell(to); to.scrollIntoView?.({ block: "nearest" }); }
  };
  // scroll-spy: the section whose head has passed the top of the body is the active category (the body is the
  // sections' offset parent)
  const spy = (): void => {
    const top = body.scrollTop + 8;
    let id: EmojiSection | null = null;
    for (const s of body.querySelectorAll<HTMLElement>(".m-emo-sec")) { if (s.offsetTop <= top) id = s.getAttribute("data-s") as EmojiSection; else break; }
    active.set(id ?? (sections()[0]?.id ?? null));
  };
  const jump = (id: EmojiSection): void => {
    const sec = body.querySelector<HTMLElement>(`.m-emo-sec[data-s="${id}"]`);
    if (!sec) return;
    ensureShown(id);
    active.set(id);
    body.scrollTo?.({ top: sec.offsetTop, behavior: moving() ? "smooth" : "auto" });
  };

  // ------------------------------------------------------------------ category buttons with a gliding marker
  const navIds = (): EmojiSection[] => (props.categories === false ? [] : sections().filter((s) => s.id !== "search").map((s) => s.id));
  const marker = h("span", { class: "m-emo-marker", "aria-hidden": "true" }) as HTMLElement;
  const nav = props.categories === false ? null : h("div", {
    class: "m-emo-nav", role: "toolbar", "aria-label": () => L().categories ?? t`Categories`,
    onKeyDown: (e: KeyboardEvent) => { roving(e, [...(e.currentTarget as Element).querySelectorAll<HTMLElement>(".m-emo-cat")], { horizontal: true }); },
  }, marker, () => navIds().map((id, i) => h("button", {
    type: "button", class: () => cx("m-emo-cat", active() === id && "is-on"), "data-s": id, tabindex: () => ((active() ?? navIds()[0]) === id || (!active() && i === 0) ? "0" : "-1"),
    "aria-label": () => L().groups?.[id] ?? GROUP_NAMES[id](), title: () => L().groups?.[id] ?? GROUP_NAMES[id](), "aria-current": () => (active() === id ? "true" : null),
    onClick: () => jump(id),
  }, icon(props.categoryIcons?.[id] ?? ICONS[id], "m-emo-cat-icon")))) as HTMLElement | null;
  if (nav) {
    const ind = slidingIndicator(marker, nav, { motion: moving, duration: 260 });
    effect(() => { const id = active(); navIds(); queueMicrotask(() => ind.moveTo(id ? nav.querySelector(`.m-emo-cat[data-s="${id}"]`) : null)); });
  }

  // ------------------------------------------------------------------ skin tone picker
  const toneRow = (): unknown => {
    if (!toneOpen()) return null;
    const row = h("div", {
      class: "m-emo-tones", role: "radiogroup", "aria-label": () => L().skinTone ?? t`Skin tone`,
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); toneOpen.set(false); root.querySelector<HTMLElement>(".m-emo-tone")?.focus(); return; }
        roving(e, [...(e.currentTarget as Element).querySelectorAll<HTMLElement>("button")], { horizontal: true });
      },
    }, [0, 1, 2, 3, 4, 5].map((n) => h("button", {
      type: "button", role: "radio", class: () => cx("m-emo-tone-opt", tone() === n && "is-on"), "aria-checked": () => String(tone() === n),
      tabindex: () => (tone() === n ? "0" : "-1"), "aria-label": () => L().tones?.[n] ?? TONE_NAMES()[n] ?? String(n),
      onClick: () => { setTone(n); toneOpen.set(false); root.querySelector<HTMLElement>(".m-emo-tone")?.focus(); },
    }, withTone(HAND, n)))) as HTMLElement;
    if (moving()) queueMicrotask(() => [...row.children].forEach((b, i) => play(b, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1)" }], { duration: 260, delay: i * 30, easing: "back", fill: "backwards" })));
    queueMicrotask(() => row.querySelector<HTMLElement>("[aria-checked='true']")?.focus());
    return row;
  };
  const toneButton = props.skinTones === false ? null : h(IconButton, {
    class: "m-emo-tone", size: "sm", pressed: () => toneOpen(), "aria-expanded": () => String(toneOpen()),
    icon: () => withTone(HAND, tone()), label: () => `${L().skinTone ?? t`Skin tone`}: ${L().tones?.[tone()] ?? TONE_NAMES()[tone()]}`,
    onClick: () => toneOpen.set(!toneOpen.peek()),
  });

  // ------------------------------------------------------------------ search, body, preview
  const search = props.search === false ? null : h(SearchBox, {
    value: q, size: "sm", debounce: 60, class: "m-emo-search", placeholder: () => val(props.placeholder) ?? L().placeholder ?? t`Search emoji`, label: () => L().search ?? t`Search emoji`,
    onSearch: () => { body?.scrollTo?.({ top: 0 }); },
    onEnter: () => { const first = sections()[0]?.emoji[0]; if (q.peek().trim() && first) pick(first); },
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowDown") { const c = body.querySelector<HTMLElement>(".m-emo-e"); if (c) { e.preventDefault(); focusCell(c); } } },
    inputRef: (el: HTMLInputElement) => { if (props.autoFocus) queueMicrotask(() => el.focus()); },
  });
  const count = (): string => { const s = sections(); return q().trim() && s[0] ? t`${s[0].emoji.length} emoji` : ""; };
  body = h("div", {
    class: "m-emo-body", onScroll: spy, onKeyDown: onGridKey,
    onFocusIn: (e: FocusEvent) => { const c = (e.target as Element).closest?.(".m-emo-e") as HTMLElement | null; if (c) { focusCell(c); hovered.set(untrack(data)?.byChar.get(c.getAttribute("data-c") ?? "") ?? null); } },
    onPointerOver: (e: PointerEvent) => { const c = (e.target as Element).closest?.(".m-emo-e"); if (c) hovered.set(untrack(data)?.byChar.get(c.getAttribute("data-c") ?? "") ?? null); },
  }, () => {
    if (failed()) return h(Empty, { size: "sm", title: () => L().noResults ?? t`No emoji found` });
    if (!data()) return h("div", { class: "m-emo-loading" }, h(Spinner, { size: "sm", label: () => L().loading ?? t`Loading emoji` }));
    const s = sections();
    if (q().trim() && !s[0]?.emoji.length) return h(Empty, { size: "sm", icon: "🔍", title: () => L().noResults ?? t`No emoji found` });
    // the first emoji holds the Tab stop until another is focused
    if (!current || !s.some((x) => x.emoji.some((e) => e.char === current))) current = s[0]?.emoji[0]?.char ?? null;
    untrack(() => queueMicrotask(spy));
    return s.map(sectionOf);
  }) as HTMLElement;
  const previewEl = props.preview === false ? null : h("div", { class: "m-emo-preview", "aria-hidden": "true" },
    h("span", { class: "m-emo-preview-e" }, () => { const e = hovered(); return e ? withTone(e, e.tones ? tone() : 0) : withTone(HAND, tone()); }),
    h("span", { class: "m-emo-preview-name" }, () => { const e = hovered(); return e ? nameOf(e) : L().picker ?? t`Pick an emoji`; }));

  root = h("div", {
    class: () => cx("m-emo", val(props.class)), role: "group", "aria-label": () => L().picker ?? t`Emoji`,
    ref: (el: HTMLElement) => setStyle(el, { "--m-emo-cols": cols }),
  },
  h("div", { class: "m-emo-top" }, search, toneButton),
  toneRow,
  nav,
  body,
  previewEl,
  h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, count)) as HTMLElement;
  if (moving()) queueMicrotask(() => { if (root.isConnected) play(root, [{ opacity: 0, transform: "translateY(6px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "out" }); });
  return root;
}
