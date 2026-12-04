// LiveCursors (march/social): other people's cursors over any container. A layer that fills its positioned parent
// (pointer-events: none, aria-hidden) draws each remote cursor in its peer colour with a name tag, optional selection
// rectangles, click ripples and a chat bubble at the cursor; idle cursors fade. Positions arrive at 10–20 Hz from any
// channel (the `cursors` prop or `peerCursor(id, pos)`), and one spring on the shared motion clock glides every cursor
// to its target, writing only `transform` (compositor): 50 cursors stay cheap. trackCursor() / onLocalMove turn the
// local pointer into throttled positions to send. No network of ours: you carry the positions.
import "./live-cursors.css";
import { effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, later } from "../../../core/util.ts";
import { peerColor } from "../../../ui/format.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { announce as say } from "../../../managers/announcer/index.ts";
import { play, type Played } from "../../../motion/play.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { timeScale } from "../../../motion/engine/config.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A point: 0–1 fractions of the container (`units: "ratio"`) or px from its top left (`units: "px"`). */
export interface CursorPos { x: number; y: number }
/** A rectangle in the same space as the cursor's x / y. */
export interface CursorRect { x: number; y: number; width: number; height: number }
/** One remote cursor. */
export interface RemoteCursor {
  id: string;
  /** Name on the tag. */
  name?: string | undefined;
  x: number;
  y: number;
  /** Own colour instead of the hashed palette colour. */
  color?: ColorToken | undefined;
  /** pointer: an arrow with a name tag · caret: a thin text caret with a name flag on top. */
  shape?: "pointer" | "caret" | undefined;
  /** Caret height in px (the line height under it). */
  height?: number | undefined;
  /** Selection rectangles (same coordinate space as x / y). */
  selection?: readonly CursorRect[] | null | undefined;
  /** Cursor chat: a bubble at the cursor while set. */
  chat?: string | null | undefined;
  /** Shown faded (the sender says so); otherwise it fades after `idleAfter` without moving. */
  idle?: boolean | undefined;
  /** Hidden (their pointer left the area); the cursor stays and comes back on the next position. */
  hidden?: boolean | undefined;
  /** A counter: each increase plays a click ripple at the cursor. */
  clicks?: number | undefined;
}
/** A named animation: off, a preset, timing, or your own `(el, phase) => play(…)`. */
export type CursorMotion = NamedMotion<"enter" | "leave" | "ripple">;
/** The imperative side of LiveCursors (from the `api` prop). */
export interface LiveCursorsApi {
  /** Add or move a cursor (fields merge into what it has); null removes it. */
  peerCursor(id: string, pos: Partial<RemoteCursor> | null): void;
  /** A click ripple at the cursor (or at `at`). */
  click(id: string, at?: CursorPos): void;
  /** Cursor chat: show `text` at the cursor; null hides it. */
  say(id: string, text: string | null): void;
  remove(id: string): void;
  clear(): void;
  /** Ids drawn now. */
  ids(): string[];
}
/** Texts LiveCursors says to screen readers (with `announce`). */
export interface LiveCursorsLabels { joined?: (name: string) => string; left?: (name: string) => string; said?: (name: string, text: string) => string }

export interface LiveCursorsProps {
  /** The remote cursors (reactive; may change every frame: nodes are kept, only transforms move). @tr Uzak imleçler (canlı; her karede değişebilir: düğümler korunur, yalnız transform değişir). */
  cursors?: MaybeFn<readonly RemoteCursor[] | undefined>;
  /** ratio: x / y are 0–1 fractions of the container (default) · px: already-converted px from its top left (pan / zoom). @tr ratio: x / y kapsayıcının 0–1 kesirleri (varsayılan) · px: sol üstten zaten dönüştürülmüş px (kaydırma / yakınlaştırma). */
  units?: MaybeFn<"ratio" | "px" | undefined>;
  /** Glide between positions on a spring. false jumps (e.g. while your viewport pans). Default true. @tr Konumlar arasında yayla süzülür. false atlar (ör. görünüm kayarken). Varsayılan true. */
  smooth?: MaybeFn<boolean | undefined>;
  /** Spring of the glide: `{ stiffness, damping }` (default 300 / 34). @tr Süzülmenin yayı: `{ stiffness, damping }` (varsayılan 300 / 34). */
  spring?: { stiffness?: number | undefined; damping?: number | undefined } | undefined;
  /** ms without a move before a cursor fades (default 6000; 0 never). @tr İmlecin solmasından önce hareketsiz geçen ms (varsayılan 6000; 0 hiç). */
  idleAfter?: number | undefined;
  /** Shape of cursors that do not say: pointer (default) or caret. @tr Kendisi belirtmeyen imleçlerin biçimi: pointer (varsayılan) ya da caret. */
  shape?: MaybeFn<"pointer" | "caret" | undefined>;
  /** Caret height in px when a cursor gives none (default 20). @tr İmleç kendi yüksekliğini vermezse caret yüksekliği, px (varsayılan 20). */
  caretHeight?: number | undefined;
  /** Carets blink. Default true. @tr Caret'ler yanıp söner. Varsayılan true. */
  blink?: MaybeFn<boolean | undefined>;
  /** Name tags: true (default), false, or `(cursor) => node`. @tr Ad etiketleri: true (varsayılan), false ya da `(cursor) => node`. */
  tags?: boolean | ((c: RemoteCursor) => unknown) | undefined;
  /** Own pointer drawing: `(cursor) => node` instead of the arrow. @tr Kendi işaretçi çiziminiz: ok yerine `(cursor) => node`. */
  pointer?: ((c: RemoteCursor) => unknown) | undefined;
  /** Draw selection rectangles. Default true. @tr Seçim dikdörtgenlerini çizer. Varsayılan true. */
  selections?: MaybeFn<boolean | undefined>;
  /** Click ripples. Default true. @tr Tıklama halkaları. Varsayılan true. */
  ripples?: MaybeFn<boolean | undefined>;
  /** Cursor chat bubbles. Default true. @tr İmleç sohbet balonları. Varsayılan true. */
  chat?: MaybeFn<boolean | undefined>;
  /** Palette the peer colour is hashed into (the same default as PresenceStack). @tr Eş renginin seçildiği palet (PresenceStack ile aynı varsayılan). */
  palette?: readonly ColorToken[] | undefined;
  /** Own colour per cursor (a cursor's `color` wins). @tr İmleç başına kendi renginiz (imlecin kendi `color` değeri önce gelir). */
  colorOf?: ((c: RemoteCursor) => ColorToken | undefined) | undefined;
  /** Your pointer over the container, throttled, in `units` (null when it leaves): send it to the others. @tr Kapsayıcı üzerindeki kendi işaretçiniz, seyreltilmiş, `units` biriminde (çıkınca null): ötekilere gönderin. */
  onLocalMove?: ((pos: CursorPos | null) => void) | undefined;
  /** Your press over the container (send it as a click). @tr Kapsayıcı üzerindeki kendi basışınız (tıklama olarak gönderin). */
  onLocalClick?: ((pos: CursorPos) => void) | undefined;
  /** ms between local positions (default 50: 20 Hz). @tr Yerel konumlar arasındaki ms (varsayılan 50: 20 Hz). */
  throttle?: number | undefined;
  /** Element whose box the local pointer is measured in (default the parent). @tr Yerel işaretçinin ölçüldüğü öğe (varsayılan üst öğe). */
  area?: (() => Element | null | undefined) | undefined;
  /** Say joins, leaves and chat politely to screen readers ("Ayşe joined"). Default false. @tr Katılma, ayrılma ve sohbeti ekran okuyuculara kibarca söyler ("Ayşe katıldı"). Varsayılan false. */
  announce?: MaybeFn<boolean | undefined>;
  /** Announced texts. @tr Duyurulan metinler. */
  labels?: LiveCursorsLabels | undefined;
  /** All motion: false / "none" turns glide and animations off. @tr Bütün hareket: false / "none" süzülmeyi ve animasyonları kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** A cursor appearing (default pop). @tr Bir imlecin belirmesi (varsayılan pop). */
  enter?: CursorMotion | undefined;
  /** A cursor going (default fade + shrink). @tr Bir imlecin gidişi (varsayılan solarak küçülme). */
  leave?: CursorMotion | undefined;
  /** The click ripple (default a ring that grows and fades). @tr Tıklama halkası (varsayılan büyüyüp solan halka). */
  ripple?: CursorMotion | undefined;
  /** Receives the imperative API (peerCursor, click, say, remove, clear). @tr Buyurucu API'yi alır (peerCursor, click, say, remove, clear). */
  api?: ((api: LiveCursorsApi) => void) | undefined;
  /** Extra class on the layer. @tr Katmana eklenen sınıf. */
  class?: ClassProp;
}


export interface TrackCursorOptions {
  /** The local pointer, throttled (null when it leaves the area). */
  onMove: (pos: CursorPos | null) => void;
  /** A press in the area. */
  onClick?: ((pos: CursorPos) => void) | undefined;
  /** ms between calls (default 50). The last position is always delivered. */
  throttle?: number | undefined;
  /** ratio (default): 0–1 of the area · px: from its top left. */
  units?: "ratio" | "px" | undefined;
}
/** Turn the local pointer over `area` into throttled positions to send. Returns stop (also run with the owner). */
export function trackCursor(area: Element, o: TrackCursorOptions): () => void {
  let last = 0, pending: CursorPos | null | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const pos = (e: PointerEvent): CursorPos => {
    const r = area.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    return o.units === "px" ? { x: px, y: py } : { x: r.width ? px / r.width : 0, y: r.height ? py / r.height : 0 };
  };
  const flush = (): void => {
    timer = undefined;
    if (pending === undefined) return;
    const p = pending;
    pending = undefined; last = Date.now();
    o.onMove(p);
  };
  const send = (p: CursorPos | null): void => {
    pending = p;
    const wait = (o.throttle ?? 50) - (Date.now() - last);
    if (wait <= 0 || p === null) { if (timer) clearTimeout(timer); flush(); } else if (!timer) timer = later(flush, wait);
  };
  const offs = [
    on<PointerEvent>(area, "pointermove", (e) => send(pos(e))),
    on(area, "pointerleave", () => send(null)),
    on<PointerEvent>(area, "pointerdown", (e) => o.onClick?.(pos(e))),
  ];
  return owned(() => { for (const f of offs) f(); if (timer) clearTimeout(timer); });
}

type Rec = {
  id: string; data: RemoteCursor; el: HTMLElement; body: HTMLElement; glyph: HTMLElement; tag: HTMLElement | null; name: HTMLElement | null; bubble: HTMLElement;
  sel: HTMLElement; rects: HTMLElement[];
  px: number; py: number; vx: number; vy: number; tx: number; ty: number;
  moved: number; op: number; flip: boolean; shape: string; blink: Played | null; clicks: number; leaving: boolean; fromApi: boolean;
};


const ARROW = "M3 2.5v15.2l4.3-4.1 2.9 6.6 2.7-1.2-2.9-6.5 6-.3z";

/** `<div class="board"><LiveCursors cursors={$cursors} onLocalMove={(p) => channel.send({ cursor: p })} /></div>` */
export function LiveCursors(props: LiveCursorsProps): Element {
  const L = (): LiveCursorsLabels => props.labels ?? {};
  const recs = new Map<string, Rec>();
  const apiData = new Map<string, RemoteCursor>();
  let W = 0, H = 0, loop: (() => void) | null = null, idleTimer: ReturnType<typeof setTimeout> | undefined, ready = false;
  const off = (): boolean => still(props.motion);
  const ratio = (): boolean => val(props.units) !== "px";
  const speak = (s: string): void => { if (ready && val(props.announce)) say(s); };
  const k = props.spring?.stiffness ?? 300, c = props.spring?.damping ?? 34;

  const selLayer = h("div", { class: "m-cursors-sel" }) as HTMLElement;
  const fxLayer = h("div", { class: "m-cursors-fx" }) as HTMLElement;
  const curLayer = h("div", { class: "m-cursors-layer" }) as HTMLElement;
  const root = h("div", { class: () => cx("m-cursors", val(props.class)), "aria-hidden": "true" }, selLayer, fxLayer, curLayer) as HTMLElement;

  const at = (x: number, y: number): [number, number] => (ratio() ? [x * W, y * H] : [x, y]);
  const write = (r: Rec): void => {
    r.el.style.transform = `translate3d(${r.px}px, ${r.py}px, 0)`;
    const flip = W > 0 && r.px > W - 150;
    if (flip !== r.flip) { r.flip = flip; r.el.classList.toggle("is-flip", flip); }
  };
  const fade = (r: Rec): void => {
    const idleAfter = props.idleAfter ?? 6000;
    const idle = !!r.data.idle || (idleAfter > 0 && Date.now() - r.moved >= idleAfter);
    const op = r.data.hidden ? 0 : idle ? 0.32 : 1;
    if (op === r.op) return;
    const from = r.op;
    r.op = op;
    r.el.classList.toggle("is-idle", idle);
    play(r.el, [{ opacity: from }, { opacity: op }], { duration: off() ? 0 : op < from ? 600 : 180, easing: "out", fill: "forwards" });
  };
  // one timer for every idle check: the next cursor to go idle
  const armIdle = (): void => {
    const idleAfter = props.idleAfter ?? 6000;
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = undefined;
    if (idleAfter <= 0) return;
    let next = Infinity;
    for (const r of recs.values()) if (!r.leaving && r.op === 1) next = Math.min(next, r.moved + idleAfter);
    if (next < Infinity) idleTimer = later(() => { for (const r of recs.values()) if (!r.leaving) fade(r); armIdle(); }, Math.max(16, next - Date.now()));
  };

  // the glide: one spring step for every moving cursor per frame, transform only
  const step = (_t: number, dt: number): void => {
    let busy = false;
    const total = Math.min(dt / 1000, 0.1);
    for (const r of recs.values()) {
      if (r.px === r.tx && r.py === r.ty && !r.vx && !r.vy) continue;
      let left = total;
      while (left > 0) {
        const s = Math.min(left, 1 / 120);
        left -= s;
        r.vx += (-k * (r.px - r.tx) - c * r.vx) * s; r.vy += (-k * (r.py - r.ty) - c * r.vy) * s;
        r.px += r.vx * s; r.py += r.vy * s;
      }
      if (Math.abs(r.px - r.tx) < 0.1 && Math.abs(r.py - r.ty) < 0.1 && Math.abs(r.vx) < 1 && Math.abs(r.vy) < 1) { r.px = r.tx; r.py = r.ty; r.vx = r.vy = 0; }
      else busy = true;
      write(r);
    }
    if (!busy && loop) { loop(); loop = null; }
  };
  const glide = (r: Rec, snap: boolean): void => {
    if (snap || off() || val(props.smooth) === false || timeScale() === 0) {
      r.px = r.tx; r.py = r.ty; r.vx = r.vy = 0;
      write(r);
      return;
    }
    if (!loop) loop = onFrame(step, { phase: "write" });
  };

  const drawSelection = (r: Rec): void => {
    const list = val(props.selections) === false ? [] : r.data.selection ?? [];
    while (r.rects.length > list.length) r.rects.pop()?.remove();
    list.forEach((s, i) => {
      let el = r.rects[i];
      if (!el) {
        el = h("span", { class: "m-cursor-rect" }) as HTMLElement;
        r.rects.push(el); r.sel.append(el);
        if (!off()) play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "out" });
      }
      const [x, y] = at(s.x, s.y), [w, hh] = ratio() ? [s.width * W, s.height * H] : [s.width, s.height];
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${Math.max(0, w)}, ${Math.max(0, hh)})`;
    });
  };
  const drawGlyph = (r: Rec): void => {
    const shape = r.data.shape ?? val(props.shape) ?? "pointer";
    r.shape = shape;
    r.el.classList.toggle("is-caret", shape === "caret");
    r.el.style.setProperty("--m-cursor-h", `${r.data.height ?? props.caretHeight ?? 20}px`);
    r.blink?.cancel(); r.blink = null;
    const caret = shape === "caret" ? h("span", { class: "m-cursor-caret" }) as HTMLElement : null;
    if (caret && val(props.blink) !== false && !off()) r.blink = play(caret, [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0.15, offset: 0.55 }, { opacity: 0.15 }], { duration: 1100, iterations: Infinity, easing: "linear" });
    r.glyph.replaceChildren(untrack(() => (caret
      ? caret
      : props.pointer ? h("span", { class: "m-cursor-own" }, props.pointer(r.data))
        : h("svg", { class: "m-cursor-arrow", viewBox: "0 0 20 22", width: "20", height: "22" }, h("path", { d: ARROW })))) as Node);
  };
  const drawChat = (r: Rec, text: string | null): void => {
    const show = val(props.chat) !== false && !!text;
    const was = r.bubble.textContent;
    r.bubble.textContent = show ? text : "";
    r.bubble.classList.toggle("is-on", show);
    if (show && text !== was) {
      if (!off()) play(r.bubble, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "easeOutBack" });
      speak((L().said ?? ((n: string, s: string) => t`${n}: ${s}`))(r.data.name ?? r.id, text as string));
    }
  };
  const ripple = (r: Rec, p?: CursorPos): void => {
    if (val(props.ripples) === false || off()) return;
    const [x, y] = p ? at(p.x, p.y) : [r.tx, r.ty];
    const ring = h("span", { class: "m-cursor-ripple-ring" }) as HTMLElement;
    const box = h("span", { class: "m-cursor-ripple", "data-m-color": r.el.getAttribute("data-m-color") }, ring) as HTMLElement;
    box.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    fxLayer.append(box);
    const spec = props.ripple;
    const pl = spec === false ? null : typeof spec === "function" ? spec(ring, "ripple") ?? null
      : play(ring, [{ transform: "scale(.2)", opacity: 0.75 }, { transform: "scale(2.4)", opacity: 0 }], { duration: (typeof spec === "object" && spec.duration) || 560, easing: (typeof spec === "object" && spec.easing) || "out" });
    if (pl) void pl.finished.then(() => box.remove()); else box.remove();
  };

  const color = (d: RemoteCursor): ColorToken => d.color ?? props.colorOf?.(d) ?? peerColor(d.id, props.palette);
  const create = (d: RemoteCursor): Rec => {
    const tags = props.tags;
    const glyph = h("span", { class: "m-cursor-glyph" }) as HTMLElement;
    let name: HTMLElement | null = null;
    const tag = tags === false ? null : h("span", { class: "m-cursor-tag" }, typeof tags === "function" ? untrack(() => tags(d)) : (name = h("span", { class: "m-cursor-name" }, d.name ?? "") as HTMLElement)) as HTMLElement;
    const bubble = h("span", { class: "m-cursor-chat" }) as HTMLElement;
    const body = h("span", { class: "m-cursor-body" }, glyph, h("span", { class: "m-cursor-label" }, tag, bubble)) as HTMLElement;
    const el = h("div", { class: "m-cursor", "data-m-color": color(d), "data-cursor": d.id }, body) as HTMLElement;
    const sel = h("div", { class: "m-cursor-sel", "data-m-color": color(d) }) as HTMLElement;
    const [x, y] = at(d.x, d.y);
    const r: Rec = { id: d.id, data: d, el, body, glyph, tag, name, bubble, sel, rects: [], px: x, py: y, vx: 0, vy: 0, tx: x, ty: y, moved: Date.now(), op: 1, flip: false, shape: "", blink: null, clicks: d.clicks ?? 0, leaving: false, fromApi: false };
    drawGlyph(r);
    write(r);
    curLayer.append(el); selLayer.append(sel);
    drawSelection(r);
    drawChat(r, d.chat ?? null);
    fade(r);
    if (!off()) playNamed(props.enter, { preset: "pop", from: { scale: 0.4 }, duration: 260, easing: "easeOutBack" }, body, "enter");
    speak((L().joined ?? ((n: string) => t`${n} joined`))(d.name ?? d.id));
    return r;
  };
  const update = (r: Rec, d: RemoteCursor): void => {
    const prev = r.data;
    r.data = d;
    if (d.name !== prev.name && r.name) r.name.textContent = d.name ?? "";
    if (d.color !== prev.color) { const cl = color(d); r.el.setAttribute("data-m-color", cl); r.sel.setAttribute("data-m-color", cl); }
    if ((d.shape ?? val(props.shape) ?? "pointer") !== r.shape || d.height !== prev.height || (r.shape === "caret" && (val(props.blink) !== false && !off()) !== !!r.blink)) drawGlyph(r);
    if (d.selection !== prev.selection) drawSelection(r);
    if ((d.chat ?? null) !== (prev.chat ?? null)) drawChat(r, d.chat ?? null);
    if ((d.clicks ?? 0) > r.clicks) ripple(r);
    r.clicks = d.clicks ?? r.clicks;
    const [x, y] = at(d.x, d.y);
    const moved = x !== r.tx || y !== r.ty;
    if (moved) { r.tx = x; r.ty = y; r.moved = Date.now(); glide(r, false); }
    if (moved || d.idle !== prev.idle || d.hidden !== prev.hidden) fade(r);
  };
  const upsert = (d: RemoteCursor): void => {
    const r = recs.get(d.id);
    if (r && !r.leaving) update(r, d);
    else { if (r) drop(r); recs.set(d.id, create(d)); }
  };
  const drop = (r: Rec): void => { r.blink?.cancel(); r.el.remove(); r.sel.remove(); if (recs.get(r.id) === r) recs.delete(r.id); };
  const remove = (r: Rec): void => {
    if (r.leaving) return;
    r.leaving = true;
    speak((L().left ?? ((n: string) => t`${n} left`))(r.data.name ?? r.id));
    const p = off() ? null : playNamed(props.leave, { preset: "pop", from: { scale: 0.5 }, duration: 200, easing: "in" }, r.body, "leave");
    if (p) void p.finished.then(() => drop(r)); else drop(r);
  };

  // the reactive list: kept nodes, new ones enter, missing ones leave (cursors given through the API stay)
  effect(() => {
    const list = val(props.cursors) ?? [];
    val(props.units); val(props.selections); val(props.shape); val(props.blink);
    untrack(() => {
      const ids = new Set<string>();
      for (const d of list) { ids.add(d.id); apiData.delete(d.id); upsert(d); }
      for (const r of [...recs.values()]) if (!ids.has(r.id) && !apiData.has(r.id)) remove(r);
      armIdle();
    });
  });

  observeSize(root, ({ width, height }) => {
    if (width === W && height === H) return;
    W = width; H = height;
    if (!ratio()) return;
    for (const r of recs.values()) { [r.tx, r.ty] = at(r.data.x, r.data.y); glide(r, true); drawSelection(r); }
  });

  // the local pointer, when you want to send it
  if (props.onLocalMove || props.onLocalClick) {
    queueMicrotask(() => {
      const area = props.area?.() ?? root.parentElement;
      if (area) trackCursor(area, { onMove: (p) => props.onLocalMove?.(p), onClick: props.onLocalClick, throttle: props.throttle, units: val(props.units) ?? "ratio" });
    });
  }

  const api: LiveCursorsApi = {
    peerCursor(id, pos) {
      if (pos === null) { apiData.delete(id); const r = recs.get(id); if (r) remove(r); armIdle(); return; }
      const base = apiData.get(id) ?? recs.get(id)?.data;
      if (!base && (pos.x == null || pos.y == null)) return;
      const d = { ...(base ?? {}), ...(pos.x != null && pos.hidden === undefined ? { hidden: false } : {}), ...pos, id } as RemoteCursor;
      apiData.set(id, d);
      upsert(d);
      armIdle();
    },
    click(id, p) { const r = recs.get(id); if (r) ripple(r, p); },
    say(id, text) { const r = recs.get(id); if (r) { r.data = { ...r.data, chat: text }; if (apiData.has(id)) apiData.set(id, r.data); drawChat(r, text); } },
    remove(id) { api.peerCursor(id, null); },
    clear() { apiData.clear(); for (const r of [...recs.values()]) remove(r); },
    ids: () => [...recs.values()].filter((r) => !r.leaving).map((r) => r.id),
  };
  props.api?.(api);
  ready = true;
  onCleanup(() => { loop?.(); loop = null; if (idleTimer) clearTimeout(idleTimer); recs.clear(); });
  return root;
}
