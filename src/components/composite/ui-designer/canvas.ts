// DesignCanvas: the page itself, drawn by its real code (an iframe of the app, or an element of this page, built with
// source marks: `data-m-src="file:line:col"`), with the designer's layer over it: the outline of the element under the
// pointer, the selection with its name and quick actions, and where a dragged component would land. Device widths,
// zoom and an "interact" switch (the page gets the pointer back) are in its bar. A click selects, Shift adds, a double
// click edits a text in place, a drag moves an element; the designer's keys work while it has focus.
import { signal, computed, effect, untrack, onCleanup, runWithOwner } from "../../../core/reactive.ts";
import { on } from "../../../core/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, setStyle, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { measure, mutate } from "../../../motion/engine/clock.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { readMark, nodeAt, isTextOnly, textOf, pathOf, atPath, type JsxNode, type JsxDoc } from "../../../designer/jsx.ts";
import { within } from "../../../designer/edit.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { copy as copyIcon } from "../../../icons/glyphs/copy.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { code as codeIcon } from "../../../icons/glyphs/code.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { redo as redoIcon } from "../../../icons/glyphs/redo.ts";
import { play } from "../../../icons/glyphs/play.ts";
import { designKey, type Designer, type DesignDrop } from "./designer.ts";
import { DEVICES, type DesignDevice } from "./devices.ts";
export type { DesignDevice };
import type { DataSel } from "./data-items.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";


export interface DesignCanvasProps {
  /** The designer (createDesigner). @tr Tasarımcı (createDesigner). */
  designer: Designer;
  /** The page: a same-origin iframe running the app, or an element holding it; built with source marks. @tr Sayfa: uygulamayı çalıştıran aynı kökenli bir iframe ya da onu tutan bir öğe; kaynak işaretleriyle derlenmiş. */
  content: Element | null;
  /** The file's name in the source marks (default: the file's path without the leading "/"). @tr Kaynak işaretlerindeki dosya adı (varsayılan: başındaki "/" olmadan dosya yolu). */
  file?: string | undefined;
  /** Device widths in the bar (default desktop, tablet, phone); false hides the picker. @tr Çubuktaki cihaz genişlikleri (varsayılan masaüstü, tablet, telefon); false seçiciyi gizler. */
  devices?: readonly DesignDevice[] | false | undefined;
  /** The bar over the canvas (default true). @tr Tuvalin üstündeki çubuk (varsayılan true). */
  toolbar?: MaybeFn<boolean | undefined>;
  /** The quick actions over the selection: parent, duplicate, delete, show code (default true). @tr Seçimin üstündeki hızlı eylemler: üst öğe, çoğalt, sil, kodu göster (varsayılan true). */
  actions?: MaybeFn<boolean | undefined>;
  /** Outlines of every element of the file, faint (default false). @tr Dosyanın her öğesinin silik çerçevesi (varsayılan false). */
  outlines?: MaybeFn<boolean | undefined>;
  /** The page gets the pointer (clicks, typing) instead of the designer. @tr İşaretçiyi tasarımcı yerine sayfa alır (tıklama, yazma). */
  interact?: MaybeFn<boolean | undefined>;
  /** The page shows every element in its final, settled state while designed: CSS transitions and animations end at
   * once, reveal-on-scroll content is shown, `data-m-reduced` is set (default true; false: the page moves as it runs).
   * Effects a script drives (the motion engine's) follow the page's own reduced-motion setting: the host sets it. @tr Tasarlanırken sayfa her öğeyi son, oturmuş hâliyle gösterir: CSS geçişleri ve animasyonları hemen biter, kaydırınca beliren içerik görünür, `data-m-reduced` konur (varsayılan true; false: sayfa çalıştığı gibi hareket eder). Betiğin sürdüğü efektler (hareket motorununkiler) sayfanın kendi azaltılmış hareket ayarına uyar: onu barındıran ayarlar. */
  settle?: boolean | undefined;
  /** Motion of the canvas's own parts (the quick actions); the outlines never move on their own, they sit on their element. @tr Tuvalin kendi parçalarının hareketi (hızlı eylemler); çerçeveler kendiliğinden hareket etmez, öğelerinin üstünde durur. */
  motion?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: { region?: string; empty?: string; interact?: string; parent?: string; duplicate?: string; remove?: string; code?: string; inside?: string } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

type Box = { x: number; y: number; w: number; h: number };

/** `<DesignCanvas designer={d} content={iframe} />`. */
export function DesignCanvas(props: DesignCanvasProps): Element {
  const d = props.designer;
  const file = (): string => (props.file ?? d.file.path).replace(/^\/+/, "");
  const device = signal<DesignDevice>((props.devices || DEVICES)[0]!);
  const zoom = signal<number | "fit">("fit");
  const interactOwn = signal(false);
  const interact = (): boolean => val(props.interact) ?? interactOwn();
  const editing = signal(false);
  // what the layer draws, in the view's coordinates
  const hoverBoxes = signal<readonly Box[]>([]);
  const selBoxes = signal<readonly { box: Box; label: string; primary: boolean }[]>([]);
  const dropBox = signal<{ box: Box; place: DesignDrop["place"]; axis: "x" | "y" } | null>(null);
  const outlineBoxes = signal<readonly Box[]>([]);
  const dataBox = signal<Box | null>(null);
  const tick = signal(0);
  let view!: HTMLElement, stage!: HTMLElement, dev!: HTMLElement;

  // ---------------------------------------------------------------------------------------------- the page's document
  // the content is the iframe itself, or a box holding one (a host that swaps frames: the newest is used)
  const frame = (): HTMLIFrameElement | null => (props.content?.tagName === "IFRAME" ? (props.content as HTMLIFrameElement) : props.content?.querySelector("iframe") ?? null);
  const pageDoc = (): Document | null => { const f = frame(); try { return f ? f.contentDocument : props.content?.ownerDocument ?? null; } catch { return null; } };
  /** A client rect of an element of the page, in the view's coordinates. */
  const toView = (r: DOMRect): Box => {
    const v = view.getBoundingClientRect(), f = frame();
    if (!f) return { x: r.left - v.left, y: r.top - v.top, w: r.width, h: r.height };
    const fr = f.getBoundingClientRect(), k = fr.width / (f.clientWidth || fr.width || 1);
    return { x: fr.left - v.left + (f.clientLeft + r.left) * k, y: fr.top - v.top + (f.clientTop + r.top) * k, w: r.width * k, h: r.height * k };
  };
  /** A client point over the view → the page's own point. */
  const toPage = (x: number, y: number): [number, number] => {
    const f = frame();
    if (!f) return [x, y];
    const fr = f.getBoundingClientRect(), k = (f.clientWidth || fr.width) / (fr.width || 1);
    return [(x - fr.left) * k - f.clientLeft, (y - fr.top) * k - f.clientTop];
  };
  const markOf = (x: JsxNode): string => `${file()}:${x.line}:${x.col}`;
  /** The page's elements drawn by a node (several for a node inside a .map(); a fragment: its children's). */
  const elementsOf = (x: JsxNode): Element[] => {
    const doc = pageDoc();
    if (!doc) return [];
    if (x.kind === "fragment") return x.items.flatMap(elementsOf);
    if (x.kind !== "element") return [];
    return [...doc.querySelectorAll(`[data-m-src="${markOf(x).replace(/["\\]/g, "\\$&")}"]`)];
  };
  const boxOf = (els: readonly Element[]): Box[] => els.map((e) => toView(e.getBoundingClientRect())).filter((b) => b.w || b.h);
  const union = (bs: readonly Box[]): Box | null => {
    if (!bs.length) return null;
    const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
  };
  /** The node of this file drawn at a client point, with its element (outer marks of other files are skipped). */
  const hit = (cx0: number, cy0: number, skip?: JsxNode | null): { node: JsxNode; el: Element; inner: Element } | null => {
    const doc = pageDoc();
    if (!doc) return null;
    const [px, py] = toPage(cx0, cy0);
    // in this page the layer is over the content: the first element under it that is not the layer's
    let el: Element | null = frame() ? doc.elementFromPoint(px, py) : doc.elementsFromPoint(px, py).find((e) => !view.contains(e) && !e.contains(view)) ?? null;
    const jd: JsxDoc = untrack(d.doc), f = file(), inner = el;
    for (; el; el = el.parentElement) {
      const m = el.getAttribute("data-m-src");
      if (!m) continue;
      const r = readMark(m);
      if (!r || r.file.replace(/^\/+/, "") !== f) continue;
      const node = r.col ? nodeAt(jd, r.line, r.col) : jd.all.find((x) => x.line === r.line) ?? null;
      if (!node || (skip && within(node, skip))) continue;
      return { node, el, inner: inner! };
    }
    return null;
  };
  // ---------------------------------------------------------------------------------------------- data items
  // A text a component draws from data (a nav link from links={LINKS}, a pricing row, a footer link) has no mark of
  // its own: the element holding the text under the pointer is matched to a string literal of the file or of the
  // data files (d.data.find), so it can be selected, retyped in place, added to, moved and removed like any element.
  const ownText = (e: Element): boolean => [...e.childNodes].some((c) => c.nodeType === 3 && !!c.textContent?.trim());
  const dataHit = (r: { node: JsxNode; el: Element; inner: Element } | null): { sel: DataSel; el: HTMLElement } | null => {
    if (!r) return null;
    let holder: Element | null = null;
    for (let e: Element | null = r.inner; e; e = e.parentElement) { if (ownText(e)) { holder = e; break; } if (e === r.el) break; }
    // a text written in the element's own JSX is the element's (edited as its text), not data, also when a part of the
    // component holds it (a Button's label inside its <button>) and a data file has the same words
    if (!holder || (isTextOnly(r.node) && (holder === r.el || (r.el.textContent ?? "").trim() === textOf(r.node)))) return null;
    const text = (holder.textContent ?? "").trim();
    if (!text || text.length > 400) return null;
    const sel = d.data.find(text);
    return sel ? { sel, el: holder as HTMLElement } : null;
  };
  const dataEl = signal<HTMLElement | null>(null), hoverDataEl = signal<HTMLElement | null>(null);
  /** The page element showing the selected data item now (found again by its text after a rebuild). */
  const dataElNow = (): HTMLElement | null => {
    const s = untrack(d.data.sel), cur = untrack(dataEl);
    if (!s) return null;
    if (cur?.isConnected && (cur.textContent ?? "").trim() === s.text) return cur;
    const scope = untrack(d.selected)[0], roots = scope ? elementsOf(scope) : [];
    const doc = pageDoc();
    const pool: Element[] = roots.length ? roots.flatMap((r) => [r, ...r.querySelectorAll("*")]) : doc ? [...doc.querySelectorAll("body *")] : [];
    const found = (pool.find((e) => ownText(e) && (e.textContent ?? "").trim() === s.text) as HTMLElement | undefined) ?? null;
    if (found !== cur) untrack(() => dataEl.set(found));
    return found;
  };

  // ---------------------------------------------------------------------------------------------- a settled page
  // Design mode shows the page at rest: what is selected stays where it is. The rules apply inside the marked root
  // only (the whole frame, or the content element in this page), as a constructed sheet (no <style>: CSP-safe).
  const SETTLE = `.m-dz-settled, .m-dz-settled *, .m-dz-settled *::before, .m-dz-settled *::after { transition: none !important; animation-duration: 1ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; }
.m-dz-settled .m-reveal.is-pending > *, .m-dz-settled .m-reveal.is-pending:not(:has(> *)), .m-dz-settled .m-reveal.is-pending .m-reveal-item { opacity: 1 !important; transform: none !important; filter: none !important; }`;
  const settled = new WeakSet<Document>();
  const settle = (doc: Document, root: Element | null): void => {
    if (!root) return;
    root.classList.add("m-dz-settled");
    // the page's own components lay themselves out flat under `data-m-flat` (stacked steps, wrapped marquees…); the
    // host also turns the page's motion.flat(true) on, so their scripts follow
    if (root === doc.documentElement) { root.setAttribute("data-m-reduced", ""); root.setAttribute("data-m-flat", ""); }
    const Sheet = (doc.defaultView as (typeof globalThis) | null)?.CSSStyleSheet;
    if (settled.has(doc) || !Sheet || !("adoptedStyleSheets" in doc)) return;
    settled.add(doc);
    try { const sh = new Sheet(); sh.replaceSync(SETTLE); doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sh]; } catch { /* an old browser: the page moves as it runs */ }
  };
  onCleanup(() => { props.content?.classList.remove("m-dz-settled"); });

  // ---------------------------------------------------------------------------------------------- drawing the layer
  let queued = false;
  const redraw = (): void => {
    if (queued) return;
    queued = true;
    measure(() => {
      queued = false;
      if (!view?.isConnected) return;
      watch();
      const hv = untrack(d.hover), jd = untrack(d.doc);
      const hn = hv ? atPath(jd, hv) : null;
      const hb = hn && !untrack(d.drag) ? boxOf(elementsOf(hn)) : [];
      const sel = untrack(d.selected).map((x, i) => ({ x, i }));
      const sb = sel.flatMap(({ x, i }) => boxOf(elementsOf(x)).map((box) => ({ box, label: x.name || "<>", primary: i === 0 })));
      const ob = val(props.outlines) ? jd.all.flatMap((x) => boxOf(elementsOf(x))) : [];
      const de = dataElNow(), db = de ? boxOf([de])[0] ?? null : null;
      const hde = untrack(hoverDataEl), hdb = hde?.isConnected && hde !== de ? boxOf([hde])[0] ?? null : null;
      // after an edit has reached the page (it was rebuilt or patched), the selection is brought into view if it left it
      if (revealAfter && pageChanged) { revealAfter = false; keepInView(sel[0]?.x ?? null); }
      pageChanged = false;
      mutate(() => { hoverBoxes.set(hdb ? [hdb] : hb); selBoxes.set(sb); outlineBoxes.set(ob); dataBox.set(db); });
    });
  };
  effect(() => { d.hover(); d.selected(); d.doc(); d.data.sel(); hoverDataEl(); tick(); val(props.outlines); device(); zoom(); untrack(redraw); });
  // an edit of the file: once the page shows it, the selected element stays in view
  let revealAfter = false, pageChanged = false, lastSource = "";
  effect(() => { const src = d.doc().source; untrack(() => { if (lastSource && src !== lastSource) revealAfter = true; lastSource = src; }); });
  const keepInView = (x: JsxNode | null): void => {
    const el = x ? elementsOf(x)[0] : null, win = el?.ownerDocument.defaultView;
    if (!el || !win) return;
    const r = el.getBoundingClientRect(), vh = win.innerHeight || 0;
    if (vh && (r.bottom < 0 || r.top > vh)) el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
  };

  // the page changes on its own (a rebuild, an animation, a scroll): watch it
  let watched: Document | null = null, unwatch = (): void => {}, loadsOf: HTMLIFrameElement | null = null, offLoad = (): void => {};
  const watch = (): void => {
    // a new frame (the host reloaded it): listen to its loads
    const f = frame();
    if (f !== loadsOf) { offLoad(); offLoad = runWithOwner(null, () => on(f, "load", onLoad)); loadsOf = f; }
    const doc = pageDoc();
    if (doc === watched) return;
    unwatch(); unwatch = () => {}; watched = null;
    // a frame between two pages has a document with no root element yet: looked at again when it loads
    if (!doc?.documentElement) return;
    watched = doc;
    if (props.settle !== false) settle(doc, frame() ? doc.documentElement : props.content);
    const win = doc.defaultView;
    // the boxes follow the page: any scroll in it (the page's or an inner scroller's: capture), a resize, a change of
    // its elements or of their size (an image loading, a lazy part arriving)
    // a scroll moves the page under a still pointer: what is under it now is hovered (the wheel scrolls the frame)
    const bump = (): void => { rehover(); redraw(); };
    const changed = (): void => { pageChanged = true; redraw(); };
    const G = (win as (typeof globalThis) | null) ?? globalThis;
    const MO = G.MutationObserver ?? globalThis.MutationObserver;
    const mo = MO ? new MO(changed) : null;
    mo?.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "data-m-src", "style"] });
    const RO = G.ResizeObserver ?? globalThis.ResizeObserver;
    const rob = RO ? new RO(bump) : null;
    if (rob) { rob.observe(doc.documentElement); if (doc.body) rob.observe(doc.body); }
    // no owner: these live as long as this page is watched (unwatch removes them), not as long as the caller
    const offs = runWithOwner(null, () => [on(doc, "scroll", bump, { capture: true, passive: true }), on(win, "resize", bump)]);
    unwatch = () => { mo?.disconnect(); rob?.disconnect(); for (const off of offs) off(); };
    redraw();
  };
  function onLoad(): void { watch(); tick.set(untrack(tick) + 1); }
  let offStage = (): void => {};
  onCleanup(() => { unwatch(); offLoad(); offStage(); });

  // ---------------------------------------------------------------------------------------------- device and zoom
  const scale = signal(1);
  const fit = (): void => {
    if (!stage) return;
    const dv = untrack(device), z = untrack(zoom);
    if (dv.width === "fill") { scale.set(1); return; }
    if (z !== "fit") { scale.set(z); return; }
    const room = stage.clientWidth - 48;
    scale.set(Math.min(1, room > 0 ? room / dv.width : 1));
  };
  effect(() => {
    const dv = device(), k = scale();
    untrack(() => {
      if (!dev) return;
      const fill = dv.width === "fill";
      setStyle(dev, { width: fill ? "100%" : `${dv.width}px`, height: fill ? "100%" : `${dv.height ?? 900}px`, scale: fill ? "" : String(k) });
      dev.classList.toggle("is-device", !fill);
      redraw();
    });
  });
  effect(() => { device(); zoom(); untrack(fit); });

  // ---------------------------------------------------------------------------------------------- pointer
  let lastPointer: { x: number; y: number } | null = null;
  const rehover = (): void => {
    if (!lastPointer || untrack(editing) || untrack(d.drag)) return;
    const r = hit(lastPointer.x, lastPointer.y), dh = dataHit(r);
    if (dh?.el !== untrack(hoverDataEl)) hoverDataEl.set(dh?.el ?? null);
    const p = r ? pathOf(untrack(d.doc), r.node) : null, cur = untrack(d.hover);
    if ((p?.join(".") ?? "") !== (cur?.join(".") ?? "")) d.hover.set(p);
  };
  const onMove = (e: PointerEvent): void => {
    lastPointer = { x: e.clientX, y: e.clientY };
    if (untrack(editing)) return;
    const r = hit(e.clientX, e.clientY);
    const dh = dataHit(r);
    if (dh?.el !== untrack(hoverDataEl)) hoverDataEl.set(dh?.el ?? null);
    const p = r ? pathOf(untrack(d.doc), r.node) : null;
    const cur = untrack(d.hover);
    if ((p?.join(".") ?? "") !== (cur?.join(".") ?? "")) d.hover.set(p);
  };
  const onDown = (e: PointerEvent): void => {
    if (e.button !== 0 || untrack(editing)) return;
    view.focus({ preventScroll: true });
    const r = hit(e.clientX, e.clientY);
    if (!r) { d.select(null); d.data.select(null); return; }
    // a data item (a nav link, a row): selected on its own, inside its component
    const dh = dataHit(r);
    if (dh && !(e.shiftKey || e.ctrlKey || e.metaKey)) { d.select(r.node); d.data.select(dh.sel); dataEl.set(dh.el); return; }
    d.data.select(null); dataEl.set(null);
    const already = untrack(d.selected).includes(r.node);
    if (e.shiftKey || e.ctrlKey || e.metaKey) { d.select(r.node, { add: true }); return; }
    if (!already) d.select(r.node);
    // a drag moves the element (not a root: it is the page itself)
    if (d.readonly || !r.node.parent) return;
    const node = r.node;
    pointerDrag(e, {
      threshold: 6,
      onStart: () => { d.drag.set({ node }); },
      onMove: (q) => { d.over.set({ x: q.clientX, y: q.clientY }); },
      onEnd: (_q, cancelled) => {
        const at = untrack(d.drop);
        d.drag.set(null); d.over.set(null); d.drop.set(null);
        if (!cancelled && at) d.commitDrop({ node }, at);
      },
    });
  };
  /** Makes a page element's text editable in place; `write` gets the new text (Enter or leaving it); Escape cancels. */
  /** Where a text is typed: the innermost element holding all of it (a Button's label, not the <button>: a browser
   *  does not let you type inside an editable button). */
  const textHost = (el: HTMLElement): HTMLElement => {
    for (;;) {
      const all = (el.textContent ?? "").trim(), kids = [...el.children].filter((c) => (c.textContent ?? "").trim());
      if (kids.length !== 1 || (kids[0]!.textContent ?? "").trim() !== all) return el;
      el = kids[0] as HTMLElement;
    }
  };
  const editInPlace = (host: HTMLElement, write: (text: string) => void): void => {
    const el = textHost(host);
    const before = el.textContent ?? "";
    editing.set(true);
    el.contentEditable = "plaintext-only";
    if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
    el.classList.add("m-dz-editing");
    el.focus();
    const doc = el.ownerDocument, sel = doc.getSelection?.(); if (sel && doc.createRange) { const range = doc.createRange(); range.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(range); }
    const done = (keep: boolean): void => {
      el.removeEventListener("keydown", key); el.removeEventListener("blur", blur);
      el.contentEditable = "inherit"; el.classList.remove("m-dz-editing");
      editing.set(false);
      const now = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!keep || !now) el.textContent = before;
      else if (now !== before.trim()) write(now);
      view.focus({ preventScroll: true });
    };
    const key = (k: KeyboardEvent): void => {
      if (k.key === "Escape") { k.preventDefault(); done(false); }
      else if (k.key === "Enter" && !k.shiftKey) { k.preventDefault(); done(true); }
    };
    const blur = (): void => done(true);
    el.addEventListener("keydown", key); el.addEventListener("blur", blur);
  };
  /** Edits the selected text in place: a data item's, or a text-only element's. */
  const editSelected = (): boolean => {
    if (d.readonly) return false;
    if (untrack(d.data.sel)) { const el = dataElNow(); if (el) { editInPlace(el, (t) => d.data.setText(t)); return true; } return false; }
    const x = untrack(d.selected)[0];
    if (!x || !isTextOnly(x)) return false;
    const el = elementsOf(x)[0] as HTMLElement | undefined;
    if (!el || ((el.textContent ?? "").trim() !== textOf(x) && textOf(x))) return false;
    editInPlace(el, (now) => { const cur = atPath(untrack(d.doc), pathOf(untrack(d.doc), x)); if (cur) d.setText(cur, now); });
    return true;
  };
  // a double click on a text edits it in place (an element's own text, or a data item's)
  const onDbl = (e: MouseEvent): void => {
    const r = hit(e.clientX, e.clientY);
    if (!r || d.readonly) return;
    const dh = dataHit(r);
    if (dh) { d.select(r.node); d.data.select(dh.sel); dataEl.set(dh.el); }
    else { d.data.select(null); d.select(r.node); }
    editSelected();
  };

  // a drag in progress (from the palette, the layers or the canvas): where it lands
  effect(() => {
    const dr = d.drag(), p = d.over();
    untrack(() => {
      if (!dr || !p) { if (untrack(d.drop)) d.drop.set(null); dropBox.set(null); return; }
      const v = view.getBoundingClientRect();
      if (p.x < v.left || p.x > v.right || p.y < v.top || p.y > v.bottom) { d.drop.set(null); dropBox.set(null); return; }
      const at = dropAt(p.x, p.y, dr.node ?? null);
      d.drop.set(at?.drop ?? null);
      dropBox.set(at ? { box: at.box, place: at.drop.place, axis: at.axis } : null);
    });
  });
  const axisOf = (el: Element): "x" | "y" => {
    const p = el.parentElement;
    if (!p) return "y";
    const cs = p.ownerDocument.defaultView!.getComputedStyle(p);
    return (cs.display.includes("flex") && cs.flexDirection.startsWith("row")) || (cs.display.includes("grid") && cs.gridAutoFlow.startsWith("column")) || cs.display === "inline" ? "x" : "y";
  };
  /** The drop place under a point: inside a container's middle, else before / after along its parent's flow. */
  const dropAt = (x: number, y: number, moving: JsxNode | null): { drop: DesignDrop; box: Box; axis: "x" | "y" } | null => {
    const jd = untrack(d.doc);
    let r = hit(x, y, moving);
    if (!r) {
      const root = jd.roots.find((n) => jd.owners.get(n) === jd.main) ?? jd.roots[0];
      if (!root) return null;
      const b = union(boxOf(elementsOf(root)));
      return b ? { drop: { target: root, place: "inside" }, box: b, axis: "y" } : null;
    }
    // inside a .map() or an attribute: land next to the element that holds it
    while (r && r.node.slot && r.node.parent) {
      const up: JsxNode = r.node.parent;
      const els = elementsOf(up);
      r = els[0] ? { node: up, el: els[0], inner: els[0] } : null;
    }
    if (!r) return null;
    const node = r.node, b = toView(r.el.getBoundingClientRect()), v = view.getBoundingClientRect();
    const px = x - v.left, py = y - v.top, axis = axisOf(r.el);
    const t0 = axis === "x" ? (px - b.x) / (b.w || 1) : (py - b.y) / (b.h || 1);
    const container = d.isContainer(node) && (!moving || !within(node, moving));
    let place: DesignDrop["place"];
    if (!node.parent) place = "inside";
    else if (container) place = t0 < 0.22 ? "before" : t0 > 0.78 ? "after" : "inside";
    else place = t0 < 0.5 ? "before" : "after";
    if (moving && node === moving) return null;
    return { drop: { target: node, place }, box: b, axis };
  };

  // ---------------------------------------------------------------------------------------------- keys
  const hideNow = (els: readonly Element[]): void => { for (const el of els) (el as HTMLElement).style?.setProperty("visibility", "hidden"); };
  const removeNow = (): void => {
    if (untrack(d.data.item)?.array) { const el = dataElNow(); if (el) hideNow([el]); d.data.remove(); dataEl.set(null); return; }
    const xs = untrack(d.selected).filter((x) => x.parent);
    if (!xs.length) return;
    hideNow(xs.flatMap(elementsOf));
    d.remove(xs);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (untrack(editing) || (e.target as Element) !== view) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    const go = (fn: () => void): void => { e.preventDefault(); fn(); };
    if (k === "f2" || (k === "enter" && untrack(d.data.sel) && !mod)) { if (editSelected()) e.preventDefault(); return; }
    if (untrack(d.data.sel) && !d.readonly) {
      const it = untrack(d.data.item);
      if (k === "escape") return go(() => { d.data.select(null); dataEl.set(null); });
      if (it?.array) {
        if (k === "delete" || k === "backspace") return go(removeNow);
        if (mod && k === "d") return go(() => d.data.duplicate());
        if (e.altKey && (k === "arrowup" || k === "arrowleft")) return go(() => d.data.move(-1));
        if (e.altKey && (k === "arrowdown" || k === "arrowright")) return go(() => d.data.move(1));
        if (k === "insert" || (mod && k === "enter")) return go(() => d.data.add("after"));
      }
    }
    if ((k === "delete" || k === "backspace") && !mod && !d.readonly) return go(removeNow);
    designKey(d, e);
  };

  // ---------------------------------------------------------------------------------------------- the view
  const L = (k: keyof NonNullable<DesignCanvasProps["labels"]>, dflt: () => string): string => props.labels?.[k] ?? dflt();
  const boxStyle = (el: HTMLElement, b: Box): void => { setStyle(el, { translate: `${Math.round(b.x)}px ${Math.round(b.y)}px`, width: `${Math.round(b.w)}px`, height: `${Math.round(b.h)}px` }); };
  const boxEl = (cls: string, b: Box, label?: string): Element => {
    const el = h("div", { class: cls }, label ? h("span", { class: "m-dz-tag" }, label) : null) as HTMLElement;
    boxStyle(el, b);
    return el;
  };
  const primary = computed(() => d.selected()[0] ?? null);
  const btn = (icon: unknown, label: string, onClick: () => void, disabled = false): unknown =>
    h(IconButton, { icon, size: "sm" as const, variant: "ghost", label, disabled, onClick });
  const dataQuick = (): unknown => {
    const it = d.data.item(), b = dataBox();
    if (!it || !b || val(props.actions) === false || d.readonly) return null;
    const many = !!it.array;
    const bar = h("div", { class: "m-dz-quick is-data", role: "toolbar", "aria-label": () => it.str.value ?? "" },
      many ? btn(plus, t`Add an item before`, () => d.data.add("before")) : null,
      many ? btn(plus, t`Add a new item after (Insert)`, () => d.data.add("after")) : null,
      btn(editIcon, t`Edit the text (double click, F2)`, () => { editSelected(); }),
      many ? btn(copyIcon, t`Duplicate (Ctrl+D)`, () => d.data.duplicate()) : null,
      many ? btn(arrowUp, t`Move up (Alt+↑)`, () => d.data.move(-1), it.index <= 0) : null,
      many ? btn(arrowDown, t`Move down (Alt+↓)`, () => d.data.move(1), !!it.array && it.index >= it.array.items.length - 1) : null,
      many ? btn(trash, t`Delete (Del)`, removeNow) : null,
    ) as HTMLElement;
    setStyle(bar, { translate: `${Math.round(b.x + b.w)}px ${Math.round(Math.max(0, b.y - 34))}px` });
    return bar;
  };
  const quick = (): unknown => {
    if (d.data.sel()) return dataQuick();
    const x = primary(), first = selBoxes().find((s) => s.primary);
    if (!x || !first || val(props.actions) === false || d.readonly) return null;
    const bar = h("div", { class: "m-dz-quick", role: "toolbar", "aria-label": () => x.name || "<>" },
      x.parent ? h(IconButton, { icon: arrowUp, size: "sm" as const, variant: "ghost", label: L("parent", () => t`Select the parent`), onClick: () => d.select(x.parent) }) : null,
      x.parent ? h(IconButton, { icon: copyIcon, size: "sm" as const, variant: "ghost", label: L("duplicate", () => t`Duplicate (Ctrl+D)`), onClick: () => d.duplicate() }) : null,
      h(IconButton, { icon: codeIcon, size: "sm" as const, variant: "ghost", label: L("code", () => t`Show in code`), onClick: () => d.reveal.set(x) }),
      x.parent ? h(IconButton, { icon: trash, size: "sm" as const, variant: "ghost", label: L("remove", () => t`Delete (Del)`), onClick: removeNow }) : null,
    ) as HTMLElement;
    const b = first.box;
    setStyle(bar, { translate: `${Math.round(b.x + b.w)}px ${Math.round(Math.max(0, b.y - 34))}px` });
    return bar;
  };

  type MenuEntry = { label: string; run: () => void; disabled?: boolean; danger?: boolean } | null;
  const menuAt = signal<{ x: number; y: number; items: MenuEntry[] } | null>(null);
  const wrapIn = (name: string, open: string): void => { d.wrap(open, { "march/ui": [name] }); };
  const menuItems = (): MenuEntry[] => {
    const it = untrack(d.data.item), x = untrack(d.selected)[0] ?? null;
    if (it) return [
      it.array ? { label: t`Add a new item after`, run: () => d.data.add("after") } : null,
      it.array ? { label: t`Add an item before`, run: () => d.data.add("before") } : null,
      { label: t`Edit the text`, run: () => { editSelected(); } },
      it.array ? { label: t`Duplicate`, run: () => d.data.duplicate() } : null,
      it.array ? { label: t`Move up`, run: () => d.data.move(-1), disabled: it.index <= 0 } : null,
      it.array ? { label: t`Move down`, run: () => d.data.move(1), disabled: it.index >= it.array.items.length - 1 } : null,
      { label: t`Select the component`, run: () => { d.data.select(null); dataEl.set(null); } },
      it.array ? { label: t`Delete`, run: removeNow, danger: true } : null,
    ];
    if (!x) return [];
    const sib = x.parent?.items ?? [], i = sib.indexOf(x);
    return [
      isTextOnly(x) ? { label: t`Edit the text`, run: () => { editSelected(); } } : null,
      x.parent ? { label: t`Select the parent`, run: () => d.select(x.parent) } : null,
      x.parent ? { label: t`Duplicate`, run: () => d.duplicate() } : null,
      x.parent && i > 0 && !sib[i - 1]!.slot && !x.slot ? { label: t`Move up`, run: () => d.move(x, sib[i - 1]!, "before") } : null,
      x.parent && i < sib.length - 1 && !sib[i + 1]!.slot && !x.slot ? { label: t`Move down`, run: () => d.move(x, sib[i + 1]!, "after") } : null,
      x.parent ? { label: t`Wrap in a stack`, run: () => wrapIn("Stack", "Stack gap={3}") } : null,
      x.parent ? { label: t`Wrap in a card`, run: () => wrapIn("Card", "Card") } : null,
      x.parent && x.items.length ? { label: t`Remove the wrapper (keep its content)`, run: () => d.unwrap() } : null,
      d.copy !== undefined ? { label: t`Copy`, run: () => { d.copy(); } } : null,
      { label: t`Paste`, run: () => d.paste() },
      { label: t`Show in code`, run: () => d.reveal.set(x) },
      x.parent ? { label: t`Delete`, run: removeNow, danger: true } : null,
    ];
  };
  const onMenu = (e: MouseEvent): void => {
    if (d.readonly) return;
    e.preventDefault();
    const r = hit(e.clientX, e.clientY);
    if (!r) return;
    const dh = dataHit(r);
    if (dh) { d.select(r.node); d.data.select(dh.sel); dataEl.set(dh.el); }
    else if (!untrack(d.selected).includes(r.node)) { d.data.select(null); d.select(r.node); }
    const v = view.getBoundingClientRect();
    menuAt.set({ x: e.clientX - v.left, y: e.clientY - v.top, items: menuItems() });
  };
  const menuEl = (): unknown => {
    const m = menuAt();
    if (!m) return null;
    const close = (): void => { menuAt.set(null); view.focus({ preventScroll: true }); };
    const list = h("div", { class: "m-dz-menu", role: "menu", tabindex: "-1",
      onKeyDown: (e: KeyboardEvent) => {
        const items = [...list.querySelectorAll<HTMLElement>("[role=menuitem]:not([disabled])")], at = items.indexOf(list.ownerDocument.activeElement as HTMLElement);
        if (e.key === "Escape") { e.preventDefault(); close(); }
        else if (e.key === "ArrowDown") { e.preventDefault(); items[(at + 1) % items.length]?.focus(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); items[(at - 1 + items.length) % items.length]?.focus(); }
      },
      onFocusOut: (e: FocusEvent) => { if (!list.contains(e.relatedTarget as Node)) menuAt.set(null); },
    }, m.items.filter((x): x is NonNullable<MenuEntry> => !!x).map((x) => h("button", { type: "button", role: "menuitem", class: cx("m-dz-menuitem", x.danger && "is-danger"), disabled: !!x.disabled, onClick: () => { close(); x.run(); } }, x.label))) as HTMLElement;
    setStyle(list, { translate: `${Math.round(m.x)}px ${Math.round(m.y)}px` });
    queueMicrotask(() => list.querySelector<HTMLElement>("[role=menuitem]:not([disabled])")?.focus());
    return list;
  };

  const devices = props.devices === false ? [] : props.devices ?? DEVICES;
  const toolbarEl = (): unknown => (val(props.toolbar) === false ? null : h("div", { class: "m-dz-bar" },
    devices.length ? h(Segmented, { size: "sm" as const, "aria-label": t`Device`, value: () => device().id, onChange: (id: unknown) => { const x = devices.find((y) => y.id === id); if (x) device.set(x); }, options: devices.map((x) => ({ value: x.id, label: "", title: x.label, icon: x.icon })) }) : null,
    () => (device().width === "fill" ? null : h(Segmented, { size: "sm" as const, "aria-label": t`Zoom`, value: zoom, onChange: (z: unknown) => zoom.set(z as number | "fit"), options: [{ value: "fit", label: t`Fit` }, { value: 0.5, label: "50%" }, { value: 0.75, label: "75%" }, { value: 1, label: "100%" }] })),
    h("span", { class: "m-dz-fill" }),
    h(IconButton, { icon: undoIcon, size: "sm" as const, variant: "ghost", label: t`Undo (Ctrl+Z)`, disabled: () => !d.canUndo(), onClick: () => d.undo() }),
    h(IconButton, { icon: redoIcon, size: "sm" as const, variant: "ghost", label: t`Redo (Ctrl+Shift+Z)`, disabled: () => !d.canRedo(), onClick: () => d.redo() }),
    props.interact === undefined ? h(IconButton, { icon: play, size: "sm" as const, variant: () => (interactOwn() ? "solid" : "ghost"), "aria-pressed": () => String(interactOwn()), label: L("interact", () => t`Use the page (the designer lets go of the pointer)`), onClick: () => interactOwn.set(!untrack(interactOwn)) }) : null,
  ));

  const root = h("div", { class: () => cx("m-dz", interact() && "is-interact", editing() && "is-editing", props.motion === false && "is-still", val(props.class)) },
    toolbarEl(),
    h("div", { class: "m-dz-viewwrap" },
      h("div", { class: "m-dz-stage", ref: (x: HTMLElement) => { stage = x; const offs = runWithOwner(null, () => [observeSize(x, () => { fit(); redraw(); }), on(x, "scroll", () => redraw(), { passive: true })]); offStage = () => { for (const off of offs) off(); }; } },
        h("div", { class: "m-dz-device", ref: (x: HTMLElement) => { dev = x; } }, props.content ?? h("p", { class: "m-dz-empty" }, () => L("empty", () => t`The page appears here once it is built.`))),
      ),
      h("div", {
        class: "m-dz-view", tabindex: "0", role: "application",
        "aria-label": () => L("region", () => t`Design canvas: click to select, double click to edit a text, drag to move; Delete, Ctrl+D, arrows`),
        ref: (x: HTMLElement) => { view = x; },
        onPointerMove: onMove, onPointerLeave: () => { lastPointer = null; d.hover.set(null); hoverDataEl.set(null); }, onPointerDown: onDown, onDblClick: onDbl, onKeyDown: onKey, onContextMenu: onMenu,
        onWheel: (e: WheelEvent) => {
          // the stage scrolls under the layer; Ctrl+wheel zooms a device
          if (e.ctrlKey && untrack(device).width !== "fill") { e.preventDefault(); const z = untrack(zoom), cur = z === "fit" ? untrack(scale) : z; zoom.set(Math.min(2, Math.max(0.25, Math.round((cur - Math.sign(e.deltaY) * 0.1) * 100) / 100))); return; }
          const f = frame(), win = f ? f.contentWindow : null;
          if (untrack(device).width === "fill" && win) win.scrollBy({ left: e.deltaX, top: e.deltaY }); else stage.scrollBy({ left: e.deltaX, top: e.deltaY });
        },
      },
      () => outlineBoxes().map((b) => boxEl("m-dz-box is-outline", b)),
      () => hoverBoxes().map((b) => boxEl("m-dz-box is-hover", b)),
      () => selBoxes().map((s) => boxEl(cx("m-dz-box is-sel", s.primary && "is-primary"), s.box, s.primary ? s.label : undefined)),
      () => { const x = dropBox(); if (!x) return null; const b = x.box; const el = h("div", { class: cx("m-dz-drop", `is-${x.place}`, `is-${x.axis}`) }, x.place === "inside" ? h("span", { class: "m-dz-tag" }, L("inside", () => t`inside`)) : null) as HTMLElement;
        const line = x.place === "before" ? (x.axis === "y" ? { x: b.x, y: b.y - 1, w: b.w, h: 2 } : { x: b.x - 1, y: b.y, w: 2, h: b.h }) : x.place === "after" ? (x.axis === "y" ? { x: b.x, y: b.y + b.h - 1, w: b.w, h: 2 } : { x: b.x + b.w - 1, y: b.y, w: 2, h: b.h }) : b;
        boxStyle(el, line); return el; },
      () => { const b = dataBox(); return b && d.data.sel() ? boxEl("m-dz-box is-sel is-primary is-data", b, d.data.item()?.key || (d.data.item()?.array ? t`item` : t`text`)) : null; },
      quick,
      menuEl,
      ),
    ),
  );
  queueMicrotask(() => { watch(); fit(); });
  // the page may be swapped (a new iframe document after a reload): look again now and then while shown
  effect(() => { tick(); untrack(watch); });
  return root;
}
