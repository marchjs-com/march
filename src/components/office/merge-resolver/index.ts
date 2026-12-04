// MergeResolver (march/office): two people changed the same text; settle every conflict and get one text back.
// Folder: src/components/office/merge-resolver/.
//   <MergeResolver base={orig} ours={mine} theirs={yours} bind:value={$merged} onResolve={(text) => save(text)} />
// The three-way merge is march/diff's (diff3): runs that merged by themselves fold away, every conflict is a card with
// both versions side by side (changed words marked), and one press takes ours, theirs, both (either order) or your own
// text. A progress bar, n / p and the mini-map walk the conflicts; o / t / b decide the current one. Every decision
// moves on the motion engine (DiffViewer's parts): the card settles, the resolved lines unfold, the next conflict pulses.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop base|ours|theirs|lang|picks|labels|motion|readonly
//   DERIVE chunks (march/diff merge3) → resolved text (resolveMerge)
//   RENDER toolbar (Progress, ChangeNav, all-ours / all-theirs) + clean runs (folded) + conflict cards + minimap
//   ON key n|p → go to conflict; ON key o|t|b → decide; ON click Edit → Textarea
//   ANIMATE decision (settle), resolved lines (unfold), current conflict (pulse)
//   ANNOUNCE progress; EMIT value, onResolve when every conflict is settled
import "../diff-viewer/diff-viewer.css";
import "./merge-resolver.css";
import { signal, computed, effect, untrack, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { tokenLines } from "../../../ui/highlight.ts";
import { diffWords, type Segment } from "../../../diff/core.ts";
import { merge3, resolveConflict, resolveMerge, type ConflictChunk, type MergeChunk, type Resolution } from "../../../diff/merge.ts";
import { Button } from "../../actions/button/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { motionSpec, fx, flip, paint, FRAMES, DiffGap, ChangeNav, DiffMinimap, type DiffMotion, type ChangeNavLabels, type MinimapMark } from "../diff-viewer/parts.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { Resolution } from "../../../diff/merge.ts";

/** Texts MergeResolver writes (defaults are translated). */
export interface MergeResolverLabels extends ChangeNavLabels {
  resolver?: string | undefined;
  /** Names of the two sides and the base. */
  ours?: string | undefined;
  theirs?: string | undefined;
  base?: string | undefined;
  useOurs?: string | undefined;
  useTheirs?: string | undefined;
  useBoth?: string | undefined;
  useBothTheirsFirst?: string | undefined;
  edit?: string | undefined;
  save?: string | undefined;
  change?: string | undefined;
  allOurs?: string | undefined;
  allTheirs?: string | undefined;
  /** "Conflict 2". */
  conflict?: ((n: number) => string) | undefined;
  /** "3 of 5 resolved". */
  progress?: ((done: number, total: number) => string) | undefined;
  /** Shown when every conflict is settled. */
  done?: string | undefined;
  /** Shown when nothing conflicts. */
  clean?: string | undefined;
  hidden?: ((count: number) => string) | undefined;
}

/** What `api` hands out. */
export interface MergeResolverApi {
  /** Settle conflict `i` (0-based); null opens it again. */
  resolve(i: number, r: Resolution | null): void;
  /** Settle every open conflict the same way. */
  resolveAll(r: Resolution): void;
  go(i: number): void;
  next(): void;
  prev(): void;
  /** The merged text (open conflicts keep their markers). */
  text(): string;
  /** Conflicts still open. */
  open(): number;
}

export interface MergeResolverProps {
  /** The text both sides started from. @tr İki tarafın başladığı metin. */
  base?: MaybeFn<string | undefined>;
  /** Our version. @tr Bizim sürüm. */
  ours?: MaybeFn<string | undefined>;
  /** Their version. @tr Onların sürümü. */
  theirs?: MaybeFn<string | undefined>;
  /** Language of the syntax colours ("ts", "json", "md"…). @tr Sözdizimi renklerinin dili ("ts", "json", "md"…). */
  lang?: MaybeFn<string | undefined>;
  /** The merged text (output); `bind:value` keeps it. @tr Birleşmiş metin (çıktı); `bind:value` saklar. */
  value?: string | Signal<string> | undefined;
  /** Writes the merged text back (set by `bind:value`). @tr Birleşmiş metni geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: string) => void) | undefined;
  /** Called with the merged text after every decision. @tr Her karardan sonra birleşmiş metinle çağrılır. */
  onChange?: Handler<[text: string]> | undefined;
  /** Called once every conflict is settled, with the final text. @tr Tüm çakışmalar çözülünce son metinle bir kez çağrılır. */
  onResolve?: Handler<[text: string]> | undefined;
  /** Decisions by conflict number; `bind:picks` keeps them. @tr Çakışma numarasına göre kararlar; `bind:picks` saklar. */
  picks?: (Resolution | null)[] | Signal<(Resolution | null)[]> | undefined;
  /** Writes the decisions back (set by `bind:picks`). @tr Kararları geri yazar (`bind:picks` bunu verir). */
  setPicks?: ((v: (Resolution | null)[]) => void) | undefined;
  /** Which choices each conflict offers (default all: "ours", "theirs", "both", "both-theirs-first", "edit"). @tr Her çakışmanın sunduğu seçenekler (varsayılan hepsi: "ours", "theirs", "both", "both-theirs-first", "edit"). */
  choices?: readonly ("ours" | "theirs" | "both" | "both-theirs-first" | "edit")[] | undefined;
  /** Show the base text inside each conflict (default false). @tr Her çakışmanın içinde ortak atayı gösterir (varsayılan false). */
  showBase?: MaybeFn<boolean | undefined>;
  /** Unchanged lines kept around each conflict (default 3). @tr Her çakışmanın çevresinde kalan değişmemiş satırlar (varsayılan 3). */
  context?: MaybeFn<number | undefined>;
  /** Mark the changed words between the two sides (default true). @tr İki taraf arasında değişen kelimeleri işaretler (varsayılan true). */
  words?: MaybeFn<boolean | undefined>;
  /** The toolbar with progress, navigation and "all ours / all theirs" (default true). @tr İlerleme, gezinme ve "hepsi bizim / hepsi onların" içeren araç çubuğu (varsayılan true). */
  toolbar?: boolean | undefined;
  /** The mini-map strip (default true). @tr Mini harita şeridi (varsayılan true). */
  minimap?: MaybeFn<boolean | undefined>;
  /** Look only: no decisions. @tr Yalnız bakış: karar verilmez. */
  readonly?: boolean | undefined;
  /** Height of the scroll area (CSS length; default: as tall as the content). @tr Kaydırma alanının yüksekliği (CSS uzunluğu; varsayılan: içerik kadar). */
  height?: MaybeFn<string | undefined>;
  /** Own texts; defaults are the translated ones. @tr Kendi metinleriniz; varsayılanlar çevrilmiş olanlar. */
  labels?: MergeResolverLabels | undefined;
  /** Animations: true (default), false, an easing name, `{ duration, easing, stagger }` or `(el, effect) => …`. @tr Animasyonlar: true (varsayılan), false, bir yumuşatma adı, `{ duration, easing, stagger }` ya da `(el, effect) => …`. */
  motion?: MaybeFn<DiffMotion>;
  /** Receives the resolver API once. @tr Çözücü API'sini bir kez alır. */
  api?: ((api: MergeResolverApi) => void) | undefined;
  /** Extra classes (`m-mr`); parts: `m-mr-bar`, `m-mr-card`, `m-mr-side`, `m-mr-choices`, `m-mr-resolved`, `m-mr-clean`. @tr Ek sınıflar (`m-mr`); parçalar: `m-mr-bar`, `m-mr-card`, `m-mr-side`, `m-mr-choices`, `m-mr-resolved`, `m-mr-clean`. */
  class?: ClassProp;
}

type Choice = "ours" | "theirs" | "both" | "both-theirs-first" | "edit";
const sameResolution = (a: Resolution | null | undefined, b: Resolution | null | undefined): boolean =>
  a === b || (!!a && !!b && typeof a === "object" && typeof b === "object" && a.text === b.text);

/** Settle the conflicts of a three-way merge: `<MergeResolver base={b} ours={o} theirs={t} bind:value={$text} />`. */
export function MergeResolver(props: MergeResolverProps): Element {
  const [, setValue] = model<string>(props, "", "value");
  const [picks, setPicks] = model<(Resolution | null)[]>(props, [], "picks");
  const L = (): MergeResolverLabels => props.labels ?? {};
  const id = uid("m-mr");
  const spec = computed(() => motionSpec(props.motion));
  const result = computed(() => merge3(val(props.base) ?? "", val(props.ours) ?? "", val(props.theirs) ?? ""));
  const conflicts = computed(() => result().chunks.filter((c): c is ConflictChunk => c.kind === "conflict"));
  const pickOf = (i: number): Resolution | null => picks()[i] ?? null;
  const done = computed(() => conflicts().filter((c) => pickOf(c.index)).length);
  const text = computed(() => resolveMerge(result(), picks(), { ours: L().ours ?? t`Ours`, theirs: L().theirs ?? t`Theirs` }));
  const current = signal(-1);
  const editing = signal<number | null>(null);
  const draft = signal("");
  const opened = signal<Set<number>>(new Set());
  const live = signal("");
  const ro = (): boolean => !!props.readonly;
  let rowsEl!: HTMLElement;
  let scroller!: HTMLElement;
  let announcedDone = false;
  const say = (s: string): void => { live.set(""); queueMicrotask(() => live.set(s)); };

  // the merged text goes out after every change of the inputs or the decisions
  effect(() => {
    const out = text(), open = conflicts().length - done();
    untrack(() => {
      setValue(out);
      if (!open && conflicts().length && !announcedDone) { announcedDone = true; props.onResolve?.(out); }
      if (open) announcedDone = false;
    });
  });
  // new inputs: decisions start over
  let firstInput = true;
  effect(() => { result(); if (firstInput) { firstInput = false; return; } untrack(() => { setPicks([]); current.set(-1); }); });

  // ------------------------------------------------------------------ deciding
  const cardOf = (i: number): HTMLElement | null => rowsEl?.querySelector<HTMLElement>(`[data-conflict="${i}"]`) ?? null;
  const resolve = (i: number, r: Resolution | null): void => {
    if (ro()) return;
    const next = untrack(picks).slice();
    while (next.length <= i) next.push(null);
    if (sameResolution(next[i], r)) return;
    next[i] = r;
    flip(rowsEl, () => setPicks(next), spec.peek(), "unfold");
    const card = cardOf(i);
    if (card) void fx(spec.peek(), card, { kind: "settle" }, FRAMES.settle);
    const n = conflicts.peek().length, d = conflicts.peek().filter((c) => next[c.index]).length;
    say(L().progress?.(d, n) ?? t`${d} of ${n} resolved`);
    if (r && d < n) {
      // move on to the next open conflict
      const after = conflicts.peek().find((c) => c.index > i && !next[c.index]) ?? conflicts.peek().find((c) => !next[c.index]);
      if (after) queueMicrotask(() => go(after.index, false));
    }
  };
  const resolveAll = (r: Resolution): void => {
    if (ro()) return;
    const next = untrack(picks).slice();
    for (const c of conflicts.peek()) if (!next[c.index]) { while (next.length <= c.index) next.push(null); next[c.index] = r; }
    flip(rowsEl, () => setPicks(next), spec.peek(), "unfold");
    say(L().progress?.(conflicts.peek().length, conflicts.peek().length) ?? t`${conflicts.peek().length} of ${conflicts.peek().length} resolved`);
  };
  const go = (i: number, announce = true): void => {
    const n = conflicts.peek().length;
    if (!n) return;
    const k = ((i % n) + n) % n;
    current.set(k);
    const card = cardOf(k);
    if (card) {
      card.scrollIntoView?.({ block: "center", behavior: spec.peek() ? "smooth" : "auto" });
      void fx(spec.peek(), card, { kind: "pulse" }, FRAMES.pulse, 1.6);
      if (announce) card.focus({ preventScroll: true });
    }
    if (announce) say(L().conflict?.(k + 1) ?? t`Conflict ${k + 1}`);
  };
  const onKey = (e: KeyboardEvent): void => {
    if ((e.target as Element).closest?.("input, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, cur = current.peek();
    if (k === "n") { e.preventDefault(); go(cur + 1); }
    else if (k === "p") { e.preventDefault(); go(cur < 0 ? -1 : cur - 1); }
    else if (cur >= 0 && (k === "o" || k === "t" || k === "b")) { e.preventDefault(); resolve(cur, k === "o" ? "ours" : k === "t" ? "theirs" : "both"); }
  };

  // ------------------------------------------------------------------ drawing
  const lang = (): string => val(props.lang) ?? "";
  const lines = (list: readonly string[], kind: "same" | "add" | "del" | "both", segs?: (Segment[] | null)[] | null): Element[] => {
    const toks = lang() ? tokenLines(list.join("\n"), lang()) : null;
    return list.map((l, i) => h("div", { class: cx("m-mr-line", `is-${kind}`) },
      h("span", { class: "m-dv-code" }, paint(l, toks?.[i] ?? null, segs?.[i] ?? null))));
  };
  const pairSegs = (a: readonly string[], b: readonly string[]): [(Segment[] | null)[], (Segment[] | null)[]] => {
    const sa: (Segment[] | null)[] = [], sb: (Segment[] | null)[] = [];
    if (val(props.words) === false) return [sa, sb];
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const w = diffWords(a[i]!, b[i]!);
      if (w.similarity >= 0.4) { sa[i] = w.a; sb[i] = w.b; }
    }
    return [sa, sb];
  };
  const choiceLabel = (c: Choice): string => ({
    ours: L().useOurs ?? t`Use ours`, theirs: L().useTheirs ?? t`Use theirs`, both: L().useBoth ?? t`Both`,
    "both-theirs-first": L().useBothTheirsFirst ?? t`Both, theirs first`, edit: L().edit ?? t`Edit`,
  })[c];
  const keyOf: Partial<Record<Choice, string>> = { ours: "o", theirs: "t", both: "b" };
  const card = (c: ConflictChunk): Element => {
    const i = c.index, pick = pickOf(i);
    const head = h("div", { class: "m-mr-head" },
      h("span", { class: "m-mr-badge" }, L().conflict?.(i + 1) ?? t`Conflict ${i + 1}`),
      pick ? h("span", { class: "m-mr-state", "aria-hidden": "true" }, h("span", { class: "m-mr-check" }, "✓"), typeof pick === "string" ? choiceLabel(pick) : choiceLabel("edit")) : null,
      h("span", { class: "m-dv-spacer" }),
      pick && !ro() ? h(Button, { size: "sm", variant: "ghost", class: "m-mr-change", onClick: () => resolve(i, null) }, L().change ?? t`Change`) : null);
    if (editing() === i) {
      return h("div", { class: "m-mr-card is-editing", "data-conflict": String(i), "data-k": `c${i}`, tabindex: "-1", role: "group", "aria-label": L().conflict?.(i + 1) ?? t`Conflict ${i + 1}` },
        head,
        h(Textarea, { value: draft, mono: true, autosize: true, rows: Math.max(3, c.ours.length + c.theirs.length), class: "m-mr-edit", "aria-label": L().edit ?? t`Edit`,
          ref: (el: HTMLTextAreaElement) => queueMicrotask(() => el.focus()),
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); editing.set(null); } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(i); } } }),
        h("div", { class: "m-mr-choices" },
          h(Button, { size: "sm", variant: "primary", icon: check, onClick: () => save(i) }, L().save ?? t`Save`),
          h(Button, { size: "sm", variant: "ghost", onClick: () => editing.set(null) }, t`Cancel`)));
    }
    if (pick) {
      return h("div", { class: "m-mr-card is-resolved", "data-conflict": String(i), "data-k": `c${i}`, tabindex: "-1", role: "group", "aria-label": L().conflict?.(i + 1) ?? t`Conflict ${i + 1}` },
        head, h("div", { class: "m-mr-resolved" }, ...lines(resolveConflict(c, pick), "both")));
    }
    const [sa, sb] = pairSegs(c.ours, c.theirs);
    const choices = (props.choices ?? ["ours", "theirs", "both", "both-theirs-first", "edit"]) as readonly Choice[];
    return h("div", {
      class: () => cx("m-mr-card", current() === i && "is-current"), "data-conflict": String(i), "data-k": `c${i}`, tabindex: "-1", role: "group",
      "aria-label": L().conflict?.(i + 1) ?? t`Conflict ${i + 1}`, onFocusIn: () => current.set(i),
    },
      head,
      val(props.showBase) ? h("div", { class: "m-mr-side is-base" }, h("div", { class: "m-mr-side-head" }, L().base ?? t`Base`), ...lines(c.base, "same")) : null,
      h("div", { class: "m-mr-sides" },
        h("div", { class: "m-mr-side is-ours" }, h("div", { class: "m-mr-side-head" }, L().ours ?? t`Ours`), ...(c.ours.length ? lines(c.ours, "del", sa) : [h("div", { class: "m-mr-none" }, t`(removed)`)])),
        h("div", { class: "m-mr-side is-theirs" }, h("div", { class: "m-mr-side-head" }, L().theirs ?? t`Theirs`), ...(c.theirs.length ? lines(c.theirs, "add", sb) : [h("div", { class: "m-mr-none" }, t`(removed)`)]))),
      ro() ? null : h("div", { class: "m-mr-choices", role: "group", "aria-label": () => t`Resolve` },
        ...choices.map((ch) => h(Button, {
          size: "sm", variant: ch === "ours" || ch === "theirs" ? "secondary" : "ghost", class: `m-mr-use-${ch}`, "aria-keyshortcuts": keyOf[ch] ?? null,
          onClick: () => { if (ch === "edit") { draft.set([...c.ours, ...c.theirs].join("\n")); editing.set(i); } else resolve(i, ch); },
        }, choiceLabel(ch)))));
  };
  const save = (i: number): void => { const v = draft.peek(); editing.set(null); resolve(i, { text: v }); };
  const clean = (c: Extract<MergeChunk, { kind: "clean" }>, at: number, first: boolean, last: boolean): Element[] => {
    const ctx = val(props.context) ?? 3, n = c.lines.length;
    const head = first ? 0 : ctx, tail = last ? 0 : ctx;
    if (n <= head + tail + 1 || opened().has(at)) return [h("div", { class: "m-mr-clean", "data-k": `k${at}` }, ...lines(c.lines, "same"))];
    return [
      ...(head ? [h("div", { class: "m-mr-clean", "data-k": `k${at}a` }, ...lines(c.lines.slice(0, head), "same"))] : []),
      h("div", { class: "m-mr-clean", "data-k": `k${at}g` }, DiffGap({ count: n - head - tail, onOpen: () => flip(rowsEl, () => opened.set(new Set([...opened.peek(), at])), spec.peek(), "unfold"), label: L().hidden })),
      ...(tail ? [h("div", { class: "m-mr-clean", "data-k": `k${at}b` }, ...lines(c.lines.slice(n - tail), "same"))] : []),
    ];
  };
  const body = (): Element[] => {
    const cs = result().chunks;
    return cs.flatMap((c, i) => (c.kind === "clean" ? clean(c, i, i === 0, i === cs.length - 1) : [card(c)]));
  };

  const bar = props.toolbar === false ? null : h("div", { class: "m-dv-bar m-mr-bar", role: "toolbar", "aria-label": () => L().resolver ?? t`Merge` },
    h("div", { class: "m-mr-progress" },
      h(Progress, { value: () => (conflicts().length ? done() / conflicts().length : 1), max: 1, tone: () => (conflicts().length && done() === conflicts().length ? "success" : "primary"), ariaLabel: () => L().progress?.(done(), conflicts().length) ?? t`${done()} of ${conflicts().length} resolved` }),
      h("span", { class: "m-mr-progress-text" }, () => (!conflicts().length ? L().clean ?? t`No conflicts` : done() === conflicts().length ? L().done ?? t`All conflicts resolved` : L().progress?.(done(), conflicts().length) ?? t`${done()} of ${conflicts().length} resolved`))),
    h("span", { class: "m-dv-spacer" }),
    () => (ro() || !conflicts().length || done() === conflicts().length ? null : [
      h(Button, { size: "sm", variant: "ghost", class: "m-mr-all-ours", onClick: () => resolveAll("ours") }, L().allOurs ?? t`All ours`),
      h(Button, { size: "sm", variant: "ghost", class: "m-mr-all-theirs", onClick: () => resolveAll("theirs") }, L().allTheirs ?? t`All theirs`),
    ]),
    ChangeNav({ index: () => current(), total: () => conflicts().length, onPrev: () => go(current.peek() < 0 ? -1 : current.peek() - 1), onNext: () => go(current.peek() + 1), labels: { prev: L().prev ?? t`Previous conflict`, next: L().next ?? t`Next conflict`, none: L().none ?? t`No conflicts`, ...(L().counter ? { counter: L().counter } : {}) }, keys: { prev: "p", next: "n" } }));

  rowsEl = h("div", { class: "m-mr-rows" }) as HTMLElement;
  const viewBox = signal<{ top: number; size: number } | null>(null);
  const measureView = (): void => {
    const H = scroller?.scrollHeight || 0;
    viewBox.set(scroller && H > scroller.clientHeight + 1 ? { top: scroller.scrollTop / H, size: scroller.clientHeight / H } : null);
  };
  const marks = computed((): MinimapMark[] => {
    const cs = result().chunks;
    let total = 0;
    for (const c of cs) total += c.kind === "clean" ? c.lines.length : Math.max(c.ours.length, c.theirs.length) + 2;
    let at = 0;
    const out: MinimapMark[] = [];
    for (const c of cs) {
      const n = c.kind === "clean" ? c.lines.length : Math.max(c.ours.length, c.theirs.length) + 2;
      if (c.kind === "conflict") out.push({ top: at / (total || 1), size: n / (total || 1), kind: pickOf(c.index) ? "done" : "conflict", current: current() === c.index });
      at += n;
    }
    return out;
  });
  scroller = h("div", { class: "m-dv-scroll m-mr-scroll", tabindex: "0", onScroll: measureView, style: () => ({ maxHeight: val(props.height) ?? null }) }, rowsEl) as HTMLElement;
  const root = h("div", {
    class: () => cx("m-dv m-mr", ro() && "is-readonly", val(props.class)), role: "region", "aria-label": () => L().resolver ?? t`Merge`,
    "aria-describedby": `${id}-help`, onKeyDown: onKey,
  },
    bar,
    h("div", { class: "m-dv-main" }, scroller,
      () => (val(props.minimap) !== false && conflicts().length ? DiffMinimap({ marks, view: () => viewBox(), onPick: (share) => {
        let best = 0, bd = Infinity;
        marks.peek().forEach((m, i) => { const d = Math.abs(m.top - share); if (d < bd) { bd = d; best = i; } });
        go(conflicts.peek()[best]?.index ?? 0);
      } }) : null)),
    h("span", { id: `${id}-help`, class: "m-sr-only" }, () => t`n / p: next / previous conflict; o / t / b: ours / theirs / both`),
    h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => live()));

  effect(() => {
    const els = body();
    untrack(() => { rowsEl.replaceChildren(...els); queueMicrotask(measureView); });
  });
  props.api?.({
    resolve, resolveAll, go, next: () => go(current.peek() + 1), prev: () => go(current.peek() < 0 ? -1 : current.peek() - 1),
    text: () => text.peek(), open: () => conflicts.peek().length - untrack(done),
  });
  return root;
}
