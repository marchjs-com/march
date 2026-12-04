// DiffViewer (march/office): what changed between two texts (or two JSON values), side by side or in one column.
// Folder: src/components/office/diff-viewer/.
//   <DiffViewer before={oldText} after={newText} lang="ts" />
//   <DiffViewer before={v1} after={v2} json view="inline" review onReview={(d, text) => save(text)} />
// Lines come from march/diff (Myers in linear space; ignore whitespace / case; word or character highlights inside a
// changed line), syntax colours from the shared tokenizer (ui/highlight). Long unchanged runs fold into "show N hidden
// lines"; a navigator, n / p (or Alt+↓ / Alt+↑) and the mini-map move between changes; review mode accepts or rejects
// each change and hands back the resulting text. Every change moves on the motion engine (parts.ts): rows glide (FLIP),
// unfolded lines open, the current change pulses, a decided change settles.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop before|after|lang|view|context|wrap|ignoreWhitespace|ignoreCase|granularity|review|labels|motion
//   DERIVE lines (march/diff diffLines; diffAsync past `asyncFrom` lines) → hunks → folded rows (pairs in split view)
//   RENDER toolbar (titles, stats, Segmented view, Toggle wrap/whitespace, ChangeNav) + rows + minimap
//   ON key n|p|Alt+ArrowDown|Alt+ArrowUp → go to change; ON click gap → unfold (ANIMATE unfold)
//   ANIMATE rows (FLIP morph, enter), current change (pulse), decision (settle)
//   ANNOUNCE change position + stats
//   EMIT onReview(decisions, text), onView
import "./diff-viewer.css";
import { signal, computed, effect, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { tokenLines, type Token } from "../../../ui/highlight.ts";
import { diffLines, diffAsync, diffWords, hunks as hunksOf, fold, stats, type DiffLine, type Granularity, type Segment, type Hunk } from "../../../diff/core.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { columns } from "../../../icons/glyphs/columns.ts";
import { rows as rowsIcon } from "../../../icons/glyphs/rows.ts";
import { motionSpec, fx, flip, paint, FRAMES, DiffGap, ChangeNav, DiffMinimap, DiffStats, type DiffMotion, type ChangeNavLabels, type MinimapMark } from "./parts.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { DiffMotion, DiffMotionFn, DiffMotionEffect } from "./parts.ts";
export { motionSpec, fx, flip, paint, FRAMES, DiffGap, ChangeNav, DiffMinimap, DiffStats } from "./parts.ts";

/** Side by side ("split") or one column ("inline"). */
export type DiffView = "split" | "inline";
/** A review decision for one change. */
export type DiffDecision = "accept" | "reject";

/** Texts DiffViewer writes (defaults are translated). */
export interface DiffViewerLabels extends ChangeNavLabels {
  /** Accessible name of the viewer. */
  viewer?: string | undefined;
  /** Titles of the two sides. */
  before?: string | undefined;
  after?: string | undefined;
  split?: string | undefined;
  inline?: string | undefined;
  wrap?: string | undefined;
  ignoreWhitespace?: string | undefined;
  accept?: string | undefined;
  reject?: string | undefined;
  accepted?: string | undefined;
  rejected?: string | undefined;
  undo?: string | undefined;
  comparing?: string | undefined;
  identical?: string | undefined;
  /** "Show 12 hidden lines". */
  hidden?: ((count: number) => string) | undefined;
  /** Spoken stats: "3 added, 1 removed". */
  stats?: ((added: number, removed: number) => string) | undefined;
  /** Spoken when moving to a change. */
  at?: ((index: number, total: number, hunk: Hunk) => string) | undefined;
}

/** What `api` hands out. */
export interface DiffViewerApi {
  /** Go to change `i` (0-based), the next or the previous one. */
  go(i: number): void;
  next(): void;
  prev(): void;
  /** The changes (hunks) of the current diff. */
  hunks(): Hunk[];
  /** The lines of the current diff. */
  lines(): DiffLine[];
  /** The text with the accepted changes applied (rejected and undecided ones keep the old lines). */
  result(): string;
  /** Unfold every hidden run. */
  expandAll(): void;
}

export interface DiffViewerProps {
  /** The old text (or JSON value with `json`). @tr Eski metin (`json` ile bir JSON değeri). */
  before?: MaybeFn<unknown>;
  /** The new text (or JSON value with `json`). @tr Yeni metin (`json` ile bir JSON değeri). */
  after?: MaybeFn<unknown>;
  /** Compare two JSON values: written with sorted keys and two spaces, so only real changes show (default: on when a value is not a string). @tr İki JSON değerini karşılaştırır: anahtarlar sıralı ve iki boşlukla yazılır, yalnız gerçek değişiklikler görünür (varsayılan: değerlerden biri metin değilse açık). */
  json?: MaybeFn<boolean | undefined>;
  /** Language of the syntax colours ("ts", "css", "json", "md"…; default none, "json" with `json`). @tr Sözdizimi renklerinin dili ("ts", "css", "json", "md"…; varsayılan yok, `json` ile "json"). */
  lang?: MaybeFn<string | undefined>;
  /** "split" (default) or "inline"; `bind:view` keeps it. @tr "split" (varsayılan) ya da "inline"; `bind:view` saklar. */
  view?: DiffView | Signal<DiffView> | undefined;
  /** Writes the view back (set by `bind:view`). @tr Görünümü geri yazar (`bind:view` bunu verir). */
  setView?: ((v: DiffView) => void) | undefined;
  /** Called when the view changes. @tr Görünüm değişince çağrılır. */
  onView?: Handler<[view: DiffView]> | undefined;
  /** Unchanged lines kept around each change (default 3; longer runs fold). @tr Her değişikliğin çevresinde kalan değişmemiş satırlar (varsayılan 3; daha uzun bölümler katlanır). */
  context?: MaybeFn<number | undefined>;
  /** Fold long unchanged runs (default true). @tr Uzun değişmemiş bölümleri katlar (varsayılan true). */
  folding?: MaybeFn<boolean | undefined>;
  /** Wrap long lines (default false: they scroll). @tr Uzun satırları kaydırır (varsayılan false: yatay kayar). */
  wrap?: MaybeFn<boolean | undefined>;
  /** Compare without whitespace. @tr Boşlukları yok sayarak karşılaştırır. */
  ignoreWhitespace?: MaybeFn<boolean | undefined>;
  /** Compare without letter case. @tr Harf büyüklüğünü yok sayarak karşılaştırır. */
  ignoreCase?: MaybeFn<boolean | undefined>;
  /** Highlights inside a changed line: "word" (default), "char" or "none". @tr Değişen satırın içindeki vurgular: "word" (varsayılan), "char" ya da "none". */
  granularity?: MaybeFn<Granularity | undefined>;
  /** Line numbers (default true). @tr Satır numaraları (varsayılan true). */
  lineNumbers?: MaybeFn<boolean | undefined>;
  /** The mini-map strip with every change (default true). @tr Tüm değişiklikleri gösteren mini harita şeridi (varsayılan true). */
  minimap?: MaybeFn<boolean | undefined>;
  /** The toolbar: true (default), false, or which tools: "titles", "stats", "view", "wrap", "whitespace", "nav". @tr Araç çubuğu: true (varsayılan), false ya da hangi araçlar: "titles", "stats", "view", "wrap", "whitespace", "nav". */
  toolbar?: boolean | readonly ("titles" | "stats" | "view" | "wrap" | "whitespace" | "nav")[] | undefined;
  /** Accept / reject each change (default false). @tr Her değişikliği kabul / ret (varsayılan false). */
  review?: MaybeFn<boolean | undefined>;
  /** Decisions by change number; `bind:decisions` keeps them. @tr Değişiklik numarasına göre kararlar; `bind:decisions` saklar. */
  decisions?: Record<number, DiffDecision> | Signal<Record<number, DiffDecision>> | undefined;
  /** Writes the decisions back (set by `bind:decisions`). @tr Kararları geri yazar (`bind:decisions` bunu verir). */
  setDecisions?: ((v: Record<number, DiffDecision>) => void) | undefined;
  /** Called after a decision with all decisions and the resulting text. @tr Bir karardan sonra tüm kararlar ve ortaya çıkan metinle çağrılır. */
  onReview?: Handler<[decisions: Record<number, DiffDecision>, text: string]> | undefined;
  /** Height of the scroll area (CSS length; default: as tall as the rows). @tr Kaydırma alanının yüksekliği (CSS uzunluğu; varsayılan: satırlar kadar). */
  height?: MaybeFn<string | undefined>;
  /** From this many lines on, the diff is computed in slices without blocking the page (default 4000). @tr Bu kadar satırdan sonra fark, sayfayı kilitlemeden parça parça hesaplanır (varsayılan 4000). */
  asyncFrom?: number | undefined;
  /** At most this many rows are drawn; a button shows the rest (default 3000). @tr En çok bu kadar satır çizilir; bir düğme kalanını gösterir (varsayılan 3000). */
  maxRows?: number | undefined;
  /** Your own line content: `(text, side, line) => node`; undefined keeps the default (syntax colours and changed pieces). @tr Kendi satır içeriğiniz: `(metin, taraf, satır) => düğüm`; undefined varsayılanı korur (sözdizimi renkleri ve değişen parçalar). */
  renderLine?: ((text: string, side: "a" | "b", line: DiffLine) => unknown) | undefined;
  /** Shown when the two sides are the same: a node, or false for nothing (default a short note). @tr İki taraf aynıyken gösterilir: bir düğüm ya da hiçbir şey için false (varsayılan kısa bir not). */
  empty?: unknown;
  /** Own texts; defaults are the translated ones. @tr Kendi metinleriniz; varsayılanlar çevrilmiş olanlar. */
  labels?: DiffViewerLabels | undefined;
  /** Animations: true (default), false, an easing name, `{ duration, easing, stagger }` or `(el, effect) => …`. @tr Animasyonlar: true (varsayılan), false, bir yumuşatma adı, `{ duration, easing, stagger }` ya da `(el, effect) => …`. */
  motion?: MaybeFn<DiffMotion>;
  /** Receives the viewer API once. @tr Görüntüleyici API'sini bir kez alır. */
  api?: ((api: DiffViewerApi) => void) | undefined;
  /** Extra classes (`m-dv`); parts: `m-dv-bar`, `m-dv-rows`, `m-dv-row`, `m-dv-num`, `m-dv-text`, `m-dv-mark`, `m-dv-gap`, `m-dv-map`, `m-dv-review`. @tr Ek sınıflar (`m-dv`); parçalar: `m-dv-bar`, `m-dv-rows`, `m-dv-row`, `m-dv-num`, `m-dv-text`, `m-dv-mark`, `m-dv-gap`, `m-dv-map`, `m-dv-review`. */
  class?: ClassProp;
}

/** A JSON value as stable text: sorted keys, two spaces. */
export function stableJson(v: unknown): string {
  const sort = (x: unknown, depth: number): unknown => {
    if (depth > 64 || !x || typeof x !== "object") return x;
    if (Array.isArray(x)) return x.map((y) => sort(y, depth + 1));
    return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort((x as Record<string, unknown>)[k], depth + 1)]));
  };
  if (typeof v === "string") {
    try { return JSON.stringify(sort(JSON.parse(v), 0), null, 2) ?? ""; } catch { return v; }
  }
  return v === undefined ? "" : JSON.stringify(sort(v, 0), null, 2) ?? "";
}

/** The text with accepted changes applied (rejected and undecided ones keep the old lines). */
export function applyDecisions(lines: readonly DiffLine[], hs: readonly Hunk[], decisions: Readonly<Record<number, DiffDecision>>): string {
  const owner = new Int32Array(lines.length).fill(-1);
  for (const hk of hs) for (let i = hk.changeStart; i < hk.changeEnd; i++) owner[i] = hk.id;
  const out: string[] = [];
  lines.forEach((l, i) => {
    if (l.kind === "same") { out.push(l.old ?? l.text); return; }
    const take = decisions[owner[i]!] === "accept";
    if ((l.kind === "add" && take) || (l.kind === "del" && !take)) out.push(l.text);
  });
  return out.length ? `${out.join("\n")}\n` : "";
}

type Cell = { line: DiffLine; idx: number; segs: Segment[] | null };
type Row =
  | { t: "pair"; k: string; a: Cell | null; b: Cell | null; hunk: number }
  | { t: "gap"; k: string; from: number; to: number };

const keyOf = (c: Cell | null): string => (c ? `${c.line.a ?? "-"}.${c.line.b ?? "-"}` : "");

/** What changed between two texts: `<DiffViewer before={a} after={b} lang="ts" />`. */
export function DiffViewer(props: DiffViewerProps): Element {
  const [viewProp, setViewProp] = model<DiffView>(props, "split", "view");
  // the toolbar's choice holds until the prop itself changes (a read-only `view` getter still lets people switch)
  const viewPick = signal<DiffView | null>(null);
  effect(() => { viewProp(); viewPick.set(null); });
  const view = (): DiffView => viewPick() ?? viewProp();
  const setView = (v: DiffView): void => { viewPick.set(v); setViewProp(v); };
  const [decisions, setDecisions] = model<Record<number, DiffDecision>>(props, {}, "decisions");
  const L = (): DiffViewerLabels => props.labels ?? {};
  const id = uid("m-dv");
  const spec = computed(() => motionSpec(props.motion));
  const isJson = (): boolean => val(props.json) ?? (typeof val(props.before) !== "string" || typeof val(props.after) !== "string");
  const textOf = (v: unknown): string => (isJson() ? stableJson(v) : v == null ? "" : String(v));
  const lang = (): string => val(props.lang) ?? (isJson() ? "json" : "");
  const ws = signal<boolean | null>(null);
  const wrapOn = signal<boolean | null>(null);
  const ignoreWs = (): boolean => ws() ?? !!val(props.ignoreWhitespace);
  const wrap = (): boolean => wrapOn() ?? !!val(props.wrap);
  const open = signal<Set<number>>(new Set());
  const shown = signal(props.maxRows ?? 3000);
  const current = signal(-1);
  const busy = signal(false);
  const live = signal("");
  const lines = signal<DiffLine[]>([]);
  let scroller!: HTMLElement;
  let rowsEl!: HTMLElement;
  let ready = false;

  // ------------------------------------------------------------------ the diff (async past asyncFrom lines)
  let run = 0, abort: AbortController | null = null;
  effect(() => {
    const a = textOf(val(props.before)), b = textOf(val(props.after));
    const o = { ignoreWhitespace: ignoreWs(), ignoreCase: !!val(props.ignoreCase) };
    const n = ++run;
    abort?.abort();
    const big = (a.length + b.length) / 40 > (props.asyncFrom ?? 4000) && (a.split("\n").length + b.split("\n").length) > (props.asyncFrom ?? 4000);
    if (!big) { untrack(() => { lines.set(diffLines(a, b, o)); open.set(new Set()); }); return; }
    abort = new AbortController();
    busy.set(true);
    diffAsync(a, b, { ...o, signal: abort.signal }).then((r) => { if (n === run) { lines.set(r); open.set(new Set()); busy.set(false); } }, () => { if (n === run) busy.set(false); });
  });
  onCleanup(() => abort?.abort());

  const hunks = computed(() => hunksOf(lines(), val(props.context) ?? 3));
  const st = computed(() => stats(lines()));
  const toks = computed(() => {
    const l = lang();
    if (!l) return null;
    const ls = lines();
    // one tokenizer pass per side keeps multi-line strings and comments right
    const a = tokenLines(ls.filter((x) => x.a != null).map((x) => x.old ?? x.text).join("\n"), l);
    const b = tokenLines(ls.filter((x) => x.b != null).map((x) => x.text).join("\n"), l);
    return { a, b };
  });
  const tokOf = (line: DiffLine, side: "a" | "b"): Token[] | null => { const tk = toks(); const n = side === "a" ? line.a : line.b; return tk && n != null ? tk[side][n - 1] ?? null : null; };
  const hunkAt = computed(() => {
    const owner = new Int32Array(lines().length).fill(-1);
    for (const hk of hunks()) for (let i = hk.start; i < hk.end; i++) if (i >= hk.changeStart && i < hk.changeEnd) owner[i] = hk.id;
    return owner;
  });

  // ------------------------------------------------------------------ rows
  const rows = computed((): Row[] => {
    const ls = lines(), owner = hunkAt(), split = view() === "split", g = val(props.granularity) ?? "word";
    const items = val(props.folding) === false ? ls.map((_, i) => ({ t: "line" as const, i })) : fold(ls, val(props.context) ?? 3, open());
    const out: Row[] = [];
    const cell = (i: number): Cell => ({ line: ls[i]!, idx: i, segs: null });
    let k = 0;
    while (k < items.length) {
      const it = items[k]!;
      if (it.t === "gap") { out.push({ t: "gap", k: `gap:${it.from}`, from: it.from, to: it.to }); k++; continue; }
      const l = ls[it.i]!;
      if (l.kind === "same") { const c = cell(it.i); out.push({ t: "pair", k: keyOf(c), a: c, b: c, hunk: -1 }); k++; continue; }
      // a run of changes: removed lines, then added ones; paired side by side (split) or listed (inline)
      const dels: Cell[] = [], adds: Cell[] = [];
      while (k < items.length) {
        const x = items[k]!;
        if (x.t !== "line" || ls[x.i]!.kind === "same") break;
        (ls[x.i]!.kind === "del" ? dels : adds).push(cell(x.i));
        k++;
      }
      const n = Math.min(dels.length, adds.length);
      for (let p = 0; p < n; p++) {
        if (g === "none") break;
        const w = diffWords(dels[p]!.line.text, adds[p]!.line.text, { granularity: g, ignoreCase: !!val(props.ignoreCase) });
        if (w.similarity >= 0.4) { dels[p]!.segs = w.a; adds[p]!.segs = w.b; }
      }
      const hk = owner[dels[0]?.idx ?? adds[0]!.idx] ?? -1;
      if (split) for (let p = 0; p < Math.max(dels.length, adds.length); p++) {
        const a = dels[p] ?? null, b = adds[p] ?? null;
        out.push({ t: "pair", k: `${keyOf(a)}|${keyOf(b)}`, a, b, hunk: hk });
      } else {
        for (const a of dels) out.push({ t: "pair", k: keyOf(a), a, b: null, hunk: hk });
        for (const b of adds) out.push({ t: "pair", k: keyOf(b), a: null, b, hunk: hk });
      }
    }
    return out;
  });

  // ------------------------------------------------------------------ navigation
  const rowOfHunk = (i: number): HTMLElement | null => rowsEl?.querySelector<HTMLElement>(`[data-hunk="${i}"]`) ?? null;
  const go = (i: number): void => {
    const hs = hunks.peek();
    if (!hs.length) return;
    const n = ((i % hs.length) + hs.length) % hs.length;
    current.set(n);
    const el = rowOfHunk(n);
    if (el) {
      el.scrollIntoView?.({ block: "center", behavior: spec.peek() ? "smooth" : "auto" });
      for (const r of rowsEl.querySelectorAll<HTMLElement>(`[data-hunk="${n}"]`)) void fx(spec.peek(), r, { kind: "pulse" }, FRAMES.pulse, 1.6);
    }
    const hk = hs[n]!;
    const said = L().at?.(n + 1, hs.length, hk) ?? t`Change ${n + 1} of ${hs.length}: lines ${hk.bStart}–${hk.bStart + Math.max(0, hk.bLen - 1)}, ${hk.added} added, ${hk.removed} removed`;
    live.set(""); queueMicrotask(() => live.set(said));
  };
  const next = (): void => go(current.peek() + 1);
  const prev = (): void => go(current.peek() < 0 ? -1 : current.peek() - 1);
  const onKey = (e: KeyboardEvent): void => {
    if ((e.target as Element).closest?.("input, textarea, [contenteditable=true]")) return;
    const k = e.key;
    if ((k === "n" && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.altKey && k === "ArrowDown")) { e.preventDefault(); next(); }
    else if ((k === "p" && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.altKey && k === "ArrowUp")) { e.preventDefault(); prev(); }
  };
  const unfold = (from: number): void => {
    flip(rowsEl, () => open.set(new Set([...open.peek(), from])), spec.peek(), "unfold");
  };

  // ------------------------------------------------------------------ review
  const review = (): boolean => !!val(props.review);
  const decide = (hk: number, d: DiffDecision | null): void => {
    const next = { ...untrack(decisions) };
    if (d) next[hk] = d; else delete next[hk];
    setDecisions(next);
    for (const r of rowsEl.querySelectorAll<HTMLElement>(`[data-hunk="${hk}"]`)) void fx(spec.peek(), r, { kind: "settle" }, FRAMES.settle);
    props.onReview?.(next, applyDecisions(lines.peek(), hunks.peek(), next));
    live.set(""); queueMicrotask(() => live.set(d === "accept" ? L().accepted ?? t`Accepted` : d === "reject" ? L().rejected ?? t`Rejected` : L().undo ?? t`Undo`));
  };
  const reviewBar = (hk: number): Element => h("div", { class: "m-dv-row m-dv-reviewrow", "data-k": `rv:${hk}`, "data-hunk": String(hk), role: "listitem" }, h("div", { class: "m-dv-review", role: "group", "aria-label": () => t`Change ${hk + 1} of ${hunks().length}` },
    h("span", { class: "m-dv-review-name" }, () => t`Change ${hk + 1} of ${hunks().length}`),
    h("span", { class: "m-dv-spacer" }),
    () => {
      const d = decisions()[hk];
      if (d) return [
        h("span", { class: cx("m-dv-verdict", `is-${d}`) }, d === "accept" ? L().accepted ?? t`Accepted` : L().rejected ?? t`Rejected`),
        h(Button, { size: "sm", variant: "ghost", onClick: () => decide(hk, null) }, L().undo ?? t`Undo`),
      ];
      return [
        h(Button, { size: "sm", variant: "secondary", icon: check, class: "m-dv-accept", onClick: () => decide(hk, "accept") }, L().accept ?? t`Accept`),
        h(Button, { size: "sm", variant: "ghost", icon: xIcon, class: "m-dv-reject", onClick: () => decide(hk, "reject") }, L().reject ?? t`Reject`),
      ];
    }));

  // ------------------------------------------------------------------ drawing
  const num = (n: number | null): Element | null => (val(props.lineNumbers) === false ? null : h("span", { class: "m-dv-num", "aria-hidden": "true" }, n == null ? "" : String(n)));
  const textCell = (c: Cell | null, side: "a" | "b"): Element => {
    if (!c) return h("span", { class: "m-dv-text is-blank", "aria-hidden": "true" });
    const l = c.line, txt = side === "a" ? l.old ?? l.text : l.text;
    const n = side === "a" ? l.a : l.b;
    const kind = l.kind === "same" ? "same" : side === "a" ? "del" : "add";
    const spoken = kind === "add" ? t`added line ${n ?? ""}:` : kind === "del" ? t`removed line ${n ?? ""}:` : t`line ${n ?? ""}:`;
    return h("span", { class: cx("m-dv-text", `is-${kind}`) },
      h("span", { class: "m-sr-only" }, `${spoken} `),
      h("span", { class: "m-dv-sign", "aria-hidden": "true" }, kind === "add" ? "+" : kind === "del" ? "−" : " "),
      h("span", { class: "m-dv-code" }, props.renderLine?.(txt, side, l) ?? paint(txt, tokOf(l, side), c.segs)));
  };
  const drawRow = (r: Row): Element => {
    if (r.t === "gap") return h("div", { class: "m-dv-row m-dv-gaprow", "data-k": r.k, role: "listitem" },
      DiffGap({ count: r.to - r.from, onOpen: () => unfold(r.from), label: L().hidden }));
    const split = view() === "split";
    const kind = r.a && r.b && r.a === r.b ? "same" : !r.a ? "add" : !r.b ? "del" : "change";
    return h("div", {
      class: () => cx("m-dv-row", `is-${kind}`, r.hunk >= 0 && r.hunk === current() && "is-current", r.hunk >= 0 && decisions()[r.hunk] && `is-${decisions()[r.hunk]}ed`),
      "data-k": r.k, "data-hunk": r.hunk >= 0 ? String(r.hunk) : null, role: "listitem",
    },
      split
        ? [num(r.a?.line.a ?? null), textCell(r.a, "a"), num(r.b?.line.b ?? null), textCell(r.b, "b")]
        : [num(r.a?.line.a ?? null), num((r.b ?? r.a)?.line.b ?? null), textCell(r.b ?? r.a, r.b ? "b" : "a")],
    );
  };
  // rows are kept by key: an unchanged row is not drawn again
  const drawn = new Map<string, { el: Element; sig: string }>();
  const paintRows = (): void => {
    const list = rows(), max = shown();
    const sig = `${view()}|${wrap()}|${val(props.lineNumbers) !== false}|${review()}|${lang()}`;
    const keep = new Set<string>();
    const els: Element[] = [];
    const hs = hunks.peek();
    for (const r of list.slice(0, max)) {
      if (r.t === "pair" && r.hunk >= 0 && review() && (r.a ?? r.b)!.idx === hs[r.hunk]?.changeStart) {
        const k = `rv:${r.hunk}`;
        let d = drawn.get(k);
        if (!d || d.sig !== sig) { d = { el: untrack(() => reviewBar(r.hunk)), sig }; drawn.set(k, d); }
        keep.add(k);
        els.push(d.el);
      }
      const s = `${sig}|${r.t === "pair" ? `${r.hunk}|${r.a?.segs?.length ?? 0}|${r.b?.segs?.length ?? 0}|${(r.a ?? r.b)?.line.text}` : r.to}`;
      let d = drawn.get(r.k);
      if (!d || d.sig !== s) { d = { el: untrack(() => drawRow(r)), sig: s }; drawn.set(r.k, d); }
      keep.add(r.k);
      els.push(d.el);
    }
    for (const k of [...drawn.keys()]) if (!keep.has(k)) drawn.delete(k);
    const more = list.length - max;
    const tail = more > 0 ? h("div", { class: "m-dv-row m-dv-gaprow", role: "listitem" }, DiffGap({ count: more, onOpen: () => shown.set(shown.peek() + 3000), label: L().hidden })) : null;
    const apply = (): void => { rowsEl.replaceChildren(...els, ...(tail ? [tail] : [])); };
    if (ready) flip(rowsEl, apply, spec.peek()); else apply();
  };

  const hasTool = (x: string): boolean => props.toolbar !== false && (!Array.isArray(props.toolbar) || props.toolbar.includes(x as never));
  const bar = props.toolbar === false ? null : h("div", { class: "m-dv-bar", role: "toolbar", "aria-label": () => L().viewer ?? t`Changes` },
    hasTool("titles") ? h("div", { class: "m-dv-titles" },
      h("span", { class: "m-dv-title is-before" }, () => L().before ?? t`Before`),
      h("span", { class: "m-dv-arrow", "aria-hidden": "true" }, "→"),
      h("span", { class: "m-dv-title is-after" }, () => L().after ?? t`After`)) : null,
    hasTool("stats") ? DiffStats({ added: () => st().added, removed: () => st().removed, label: L().stats }) : null,
    () => (busy() ? h("span", { class: "m-dv-busy", role: "status" }, h(Spinner, { size: "sm" }), L().comparing ?? t`Comparing…`) : null),
    h("span", { class: "m-dv-spacer" }),
    hasTool("whitespace") ? h(Toggle, { class: "m-dv-ws", get value() { return ignoreWs(); }, onChange: (v: boolean | null) => ws.set(!!v) }, () => L().ignoreWhitespace ?? t`Ignore whitespace`) : null,
    hasTool("wrap") ? h(Toggle, { class: "m-dv-wrap", get value() { return wrap(); }, onChange: (v: boolean | null) => wrapOn.set(!!v) }, () => L().wrap ?? t`Wrap`) : null,
    hasTool("view") ? h(Segmented, {
      size: "sm" as const, indicator: "slide" as const, class: "m-dv-views", get "aria-label"() { return t`View`; }, get value() { return view(); }, onChange: (v: DiffView) => { setView(v); props.onView?.(v); },
      options: () => [{ value: "split", label: "", icon: columns, title: L().split ?? t`Side by side` }, { value: "inline", label: "", icon: rowsIcon, title: L().inline ?? t`Inline` }],
    }) : null,
    hasTool("nav") ? ChangeNav({ index: () => current(), total: () => hunks().length, onPrev: prev, onNext: next, labels: L(), keys: { prev: "p", next: "n" } }) : null);

  rowsEl = h("div", { class: "m-dv-rows", role: "list", "aria-label": () => L().viewer ?? t`Changes` }) as HTMLElement;
  const emptyNote = (): unknown => {
    if (busy() || lines().length === 0 || hunks().length) return null;
    if (props.empty === false) return null;
    return props.empty ?? h("div", { class: "m-dv-empty", role: "status" }, h("span", { class: "m-dv-empty-icon", "aria-hidden": "true" }, "="), L().identical ?? t`No changes`);
  };
  const viewBox = signal<{ top: number; size: number } | null>(null);
  const marks = computed((): MinimapMark[] => {
    const ls = lines(), n = ls.length || 1;
    return hunks().map((hk) => ({ top: hk.changeStart / n, size: (hk.changeEnd - hk.changeStart) / n, kind: hk.added && hk.removed ? "change" : hk.added ? "add" : "del", current: hk.id === current() }));
  });
  const measureView = (): void => {
    if (!scroller) return;
    const H = scroller.scrollHeight || 0;
    viewBox.set(H > scroller.clientHeight + 1 ? { top: scroller.scrollTop / H, size: scroller.clientHeight / H } : null);
  };
  scroller = h("div", {
    class: "m-dv-scroll", tabindex: "0", "aria-describedby": `${id}-help`, onKeyDown: onKey, onScroll: measureView,
    style: () => ({ maxHeight: val(props.height) ?? null }),
  }, rowsEl, emptyNote) as HTMLElement;
  const showMap = (): boolean => val(props.minimap) !== false;
  const root = h("div", {
    class: () => cx("m-dv", `is-${view()}`, wrap() && "is-wrap", val(props.lineNumbers) === false && "no-numbers", review() && "is-review", val(props.class)),
    role: "region", "aria-label": () => L().viewer ?? t`Changes`, onKeyDown: (e: KeyboardEvent) => { if (e.target !== scroller) onKey(e); },
  },
    bar,
    h("div", { class: "m-dv-main" }, scroller,
      () => (showMap() && hunks().length ? DiffMinimap({ marks, view: () => viewBox(), onPick: (share) => {
        const hs = hunks.peek(), n = lines.peek().length || 1;
        let best = 0, bd = Infinity;
        hs.forEach((hk, i) => { const d = Math.abs(hk.changeStart / n - share); if (d < bd) { bd = d; best = i; } });
        go(best);
      } }) : null)),
    h("span", { id: `${id}-help`, class: "m-sr-only" }, () => t`n / p: next / previous change`),
    h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => live()));

  effect(() => { paintRows(); queueMicrotask(measureView); });
  // a new diff starts from the first change
  effect(() => { lines(); current.set(-1); });
  ready = true;
  props.api?.({ go, next, prev, hunks: () => hunks.peek(), lines: () => lines.peek(), result: () => applyDecisions(lines.peek(), hunks.peek(), untrack(decisions)), expandAll: () => open.set(new Set(lines.peek().map((_, i) => i))) });
  return root;
}
