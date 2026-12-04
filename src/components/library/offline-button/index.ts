// OfflineButton (march/library): save any media URL for offline use with one press. Idle it shows a cloud with an arrow;
// pressed, a ProgressRing fills around the icon while the file downloads (press again to pause, once more to resume);
// done, the ring closes into a drawn check. Long press, right click or the context-menu key open a menu (pause,
// resume, cancel, retry, remove). It reads and drives the OfflineManager (march/managers/offline), so every button and
// DownloadQueue for the same URL shows the same download. Folder: src/components/library/offline-button/.
//
//   <OfflineButton src="/media/talk.mp4" title="Talk" poster="/media/talk.jpg" />
//   <OfflineButton src={ep.url} variant="chip" size="sm" labels={{ download: "Save" }} motion={false} />
import "./offline-button.css";
import { computed, effect, signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { locked } from "../../../ui/behave.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swipeable } from "../../../behaviors/swipe/swipe.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { offline, offlineUrl, type OfflineManager, type DownloadTask, type DownloadState } from "../../../managers/offline/index.ts";
import { defineIcon, type IconDef } from "../../../icons/svg.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { menuPanel, menuItems, type MenuItem } from "../../actions/menu/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A cloud with an arrow down: "keep this on the device". */
export const cloudDownload: IconDef = /* @__PURE__ */ defineIcon("cloud-download", ["M7 18a5 5 0 0 1-.6-9.96A6.5 6.5 0 0 1 19 9.5a4.3 4.3 0 0 1-1 8.48", "M12 11v9", "m8.5 16.5 3.5 3.5 3.5-3.5"]);

/** What the button shows: idle (not saved), a download's state, or done (saved). */
export type OfflinePhase = "idle" | Exclude<DownloadState, "canceled">;

/** Texts of an OfflineButton (each default is the built-in, translated text). */
export interface OfflineButtonLabels {
  download?: string; queued?: string; downloading?: string; paused?: string; done?: string; error?: string;
  pause?: string; resume?: string; cancel?: string; retry?: string; remove?: string; options?: string;
  /** Announced to screen readers when the state changes (per phase); `false` announces nothing. */
  announce?: Partial<Record<OfflinePhase | "removed", string>> | false;
}
/** Own icons per phase (an icon, text or node; `false`: none). */
export interface OfflineButtonIcons { download?: unknown; pause?: unknown; resume?: unknown; retry?: unknown; done?: unknown }
/** One animation: keyframes for play() or your own `(el) => …`; `false` switches it off. */
export type OfflineAnimation = PlayFrames | ((el: HTMLElement) => unknown) | false;
/** The animations of an OfflineButton. */
export interface OfflineButtonMotion {
  /** The icon that arrives when the phase changes (default: a small pop). */
  swap?: OfflineAnimation;
  /** The ring when the download completes (default: it widens and fades while the check is drawn). */
  done?: OfflineAnimation;
  /** Draw the check stroke when done (default true). */
  draw?: boolean;
}

export interface OfflineButtonProps {
  /** The media URL to save (video, audio, image…). @tr Kaydedilecek medya URL'si (video, ses, görsel…). */
  src: MaybeFn<string>;
  /** Title for lists and the accessible name (default: the file name). @tr Listelerde ve erişilebilir adda başlık (varsayılan: dosya adı). */
  title?: MaybeFn<string | undefined>;
  /** Poster / cover image URL kept with the item. @tr Öğeyle saklanan kapak görseli URL'si. */
  poster?: MaybeFn<string | undefined>;
  /** Size in bytes when known (the quota is checked before the download starts). @tr Biliniyorsa bayt cinsinden boyut (kota indirme başlamadan denetlenir). */
  bytes?: MaybeFn<number | undefined>;
  /** A group (series, playlist, course). @tr Bir grup (dizi, çalma listesi, kurs). */
  group?: MaybeFn<string | undefined>;
  /** icon (default: round icon button) · button (icon and text) · chip (small pill with text). @tr icon (varsayılan: yuvarlak ikon düğme) · button (ikon ve metin) · chip (metinli küçük hap). */
  variant?: MaybeFn<"icon" | "button" | "chip" | undefined>;
  /** sm · md (default) · lg. @tr sm · md (varsayılan) · lg. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Ring color token (default primary; a failed download turns it danger). @tr Halka renk belirteci (varsayılan primary; başarısız indirme onu danger yapar). */
  color?: ColorToken | undefined;
  /** Show the percent while downloading (button / chip; default true). @tr İndirirken yüzdeyi gösterir (button / chip; varsayılan true). */
  percent?: MaybeFn<boolean | undefined>;
  /** The long-press / right-click menu (default true); `false` turns it off. @tr Uzun basma / sağ tık menüsü (varsayılan true); `false` kapatır. */
  menu?: MaybeFn<boolean | undefined>;
  /** Extra entries at the end of the menu. @tr Menünün sonuna eklenen girdiler. */
  menuItems?: MaybeFn<readonly MenuItem[] | undefined>;
  /** Hold time in ms before the menu opens on a long press (default 500). @tr Uzun basmada menü açılmadan önceki süre, ms (varsayılan 500). */
  holdMs?: number | undefined;
  /** Texts. @tr Metinler. */
  labels?: MaybeFn<OfflineButtonLabels | undefined>;
  /** Own icons. @tr Kendi ikonlar. */
  icons?: OfflineButtonIcons | undefined;
  /** Animations: `false` / "none" off, or replace each one. @tr Animasyonlar: `false` / "none" kapalı ya da her biri değiştirilebilir. */
  motion?: MaybeFn<OfflineButtonMotion | false | "none" | undefined>;
  /** The OfflineManager to use (default: the app's `offline()`). @tr Kullanılacak OfflineManager (varsayılan: uygulamanın `offline()`'ı). */
  manager?: OfflineManager | undefined;
  /** Cannot be pressed. @tr Basılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Called when a download starts from this button. @tr Bu düğmeden bir indirme başlayınca çağrılır. */
  onSave?: ((task: DownloadTask) => void) | undefined;
  /** Called when the phase changes. @tr Aşama değişince çağrılır. */
  onPhase?: ((phase: OfflinePhase) => void) | undefined;
  /** Called after the saved file is removed from the menu. @tr Kayıtlı dosya menüden kaldırıldıktan sonra çağrılır. */
  onRemove?: ((url: string) => void) | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const RING = { sm: 28, md: 36, lg: 44 } as const;
const ATTRS = ["src", "title", "poster", "bytes", "group", "variant", "size", "color", "percent", "menu", "menuItems", "holdMs", "labels", "icons", "motion", "manager", "disabled", "onSave", "onPhase", "onRemove", "class"];
const POP: PlayFrames = [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }];
const CLOSE: PlayFrames = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.35)" }];

/** `<OfflineButton src={url} title="Episode 4" />` — download for offline: idle → ring with progress (press: pause) → check. */
export function OfflineButton(props: OfflineButtonProps): Element {
  const mgr = (): OfflineManager => props.manager ?? offline();
  const L = (): OfflineButtonLabels => val(props.labels) ?? {};
  const src = (): string => val(props.src) ?? "";
  const task = computed(() => { const m = mgr(); m.tasks(); const s = src(); return s ? m.task(s) : undefined; });
  const saved = computed(() => { const s = src(); if (!s) return false; const k = offlineUrl(s); return mgr().items().some((x) => x.url === k); });
  const phase = computed<OfflinePhase>(() => {
    const s = task()?.state();
    return s && s !== "canceled" ? s : saved() ? "done" : "idle";
  });
  const pct = (): number => Math.round((task()?.progress() ?? 0) * 100);
  const size = (): "sm" | "md" | "lg" => val(props.size) ?? "md";
  const variant = (): "icon" | "button" | "chip" => val(props.variant) ?? "icon";
  const mo = (): OfflineButtonMotion | null => { const m = val(props.motion); return m === false || m === "none" || still() ? null : m ?? {}; };
  const title = (): string => val(props.title) ?? task()?.title ?? decodeURIComponent(src().split(/[?#]/)[0]?.split("/").pop() ?? "");

  const text = (p: OfflinePhase): string => {
    const l = L();
    switch (p) {
      case "idle": return l.download ?? t`Download`;
      case "queued": return l.queued ?? t`Queued`;
      case "downloading": return l.downloading ?? t`Downloading`;
      case "paused": return l.paused ?? t`Paused`;
      case "done": return l.done ?? t`Downloaded`;
      default: return l.error ?? t`Download failed`;
    }
  };
  const actionText = (p: OfflinePhase): string => {
    const l = L();
    return p === "idle" ? "" : p === "queued" || p === "downloading" ? l.pause ?? t`Pause` : p === "paused" ? l.resume ?? t`Resume` : p === "error" ? l.retry ?? t`Retry` : l.options ?? t`Download options`;
  };
  const name = (): string => {
    const p = phase(), ti = title(), a = actionText(p);
    const running = p === "downloading" || p === "paused";
    return `${text(p)}${ti ? `: ${ti}` : ""}${running ? `, ${pct()}%` : ""}${a ? `. ${a}` : ""}`;
  };

  // ------------------------------------------------------------------ actions
  const start = (): void => {
    const s = src();
    if (!s) return;
    const tk = mgr().save(s, { title: title() || undefined, poster: val(props.poster), size: val(props.bytes), group: val(props.group) });
    props.onSave?.(tk);
  };
  const remove = async (): Promise<void> => { const s = src(); await mgr().remove(s); props.onRemove?.(offlineUrl(s)); };
  const menuOn = signal(false);
  let btn: HTMLElement | undefined, panel: HTMLElement | undefined, held = false;
  const openMenu = (): void => {
    if (val(props.menu) === false || locked(props)) return;
    menuOn.set(true);
    queueMicrotask(() => menuItems(panel)[0]?.focus());
  };
  const closeMenu = (refocus?: boolean): void => { menuOn.set(false); if (refocus) btn?.focus(); };
  const press = (): void => {
    if (held) { held = false; return; }
    if (val(props.disabled)) return;
    const tk = untrack(task);
    switch (untrack(phase)) {
      case "idle": start(); break;
      case "queued": case "downloading": tk?.pause(); break;
      case "paused": tk?.resume(); break;
      case "error": tk ? tk.retry() : start(); break;
      default: openMenu();
    }
  };
  const items = (): MenuItem[] => {
    const p = phase(), tk = task(), l = L();
    const list: MenuItem[] = [];
    if (p === "idle") list.push({ label: () => text("idle"), onSelect: start });
    if (p === "queued" || p === "downloading") list.push({ label: () => l.pause ?? t`Pause`, icon: pauseIcon, onSelect: () => tk?.pause() });
    if (p === "paused") list.push({ label: () => l.resume ?? t`Resume`, icon: playIcon, onSelect: () => tk?.resume() });
    if (p === "error") list.push({ label: () => l.retry ?? t`Retry`, icon: refresh, onSelect: () => (tk ? tk.retry() : start()) });
    if (p === "queued" || p === "downloading" || p === "paused" || p === "error") list.push({ label: () => l.cancel ?? t`Cancel`, onSelect: () => tk?.cancel() });
    if (p === "done") list.push({ label: () => l.remove ?? t`Remove download`, danger: true, onSelect: () => { void remove(); } });
    const extra = val(props.menuItems);
    if (extra?.length) list.push("-", ...extra);
    return list;
  };

  // ------------------------------------------------------------------ announcements
  const say = (p: OfflinePhase | "removed"): void => {
    const a = L().announce;
    if (a === false) return;
    const def = { idle: "", queued: t`Download queued`, downloading: t`Download started`, paused: t`Download paused`, done: t`Downloaded for offline use`, error: t`Download failed`, removed: t`Download removed` }[p];
    const msg = a?.[p] ?? def;
    if (msg) announce(title() ? `${msg}: ${title()}` : msg);
  };

  // ------------------------------------------------------------------ the visual: ring + glyph
  const glyphFor = (p: OfflinePhase): unknown => {
    const ic = props.icons ?? {};
    if (p === "done") return ic.done !== undefined ? ownIcon(ic.done, check) : h(CheckMark, { value: true, variant: "bare", label: false, class: "m-offline-check" });
    if (p === "paused") return ownIcon(ic.resume, playIcon);
    if (p === "error") return ownIcon(ic.retry, refresh);
    // downloading / queued: the arrow, and a pause glyph that shows on hover / focus
    if (p === "downloading" || p === "queued") return [h("span", { class: "m-offline-arrow" }, ownIcon(ic.download, cloudDownload)), h("span", { class: "m-offline-pause" }, ownIcon(ic.pause, pauseIcon))];
    return ownIcon(ic.download, cloudDownload);
  };
  const holder = h("span", { class: "m-offline-glyph", "aria-hidden": "true" }) as HTMLElement;
  const ring = h(ProgressRing, {
    value: () => (phase() === "done" ? 100 : pct()), size: () => RING[size()], thickness: () => (size() === "sm" ? 2.5 : 3),
    color: props.color ?? "primary", label: () => text(phase()),
  }) as HTMLElement;
  const ringBox = h("span", { class: "m-offline-ring", "aria-hidden": "true" }, ring) as HTMLElement;
  const visual = h("span", { class: "m-offline-visual" }, ringBox, holder) as HTMLElement;

  const run = (a: OfflineAnimation | undefined, el: HTMLElement, def: PlayFrames, dur: number, easing: string): Promise<unknown> => {
    if (a === false) return Promise.resolve();
    if (typeof a === "function") return Promise.resolve(a(el));
    return play(el, a ?? def, { duration: dur, easing, fill: "none" }).finished;
  };
  let shown: OfflinePhase | null = null;
  effect(() => {
    const p = phase();
    untrack(() => {
      const from = shown;
      shown = p;
      const next = h("span", { class: "m-offline-glyph-in" }, glyphFor(p)) as HTMLElement;
      holder.replaceChildren(next);
      if (from === null) return;
      props.onPhase?.(p);
      if (p !== "idle" || from === "done") say(p === "idle" ? "removed" : p);
      const m = mo();
      if (!m) return;
      if (p === "done" && from === "downloading") {
        // the ring closes outward while the check is drawn
        void run(m.done, ringBox, CLOSE, 420, "out");
        const strokes = next.querySelectorAll("svg path, svg polyline, svg line");
        if (m.draw !== false && strokes.length) void import("../../../motion/svg.ts").then((s) => { if (next.isConnected) s.drawPath(strokes, { duration: 380, easing: "out" }); });
        else void run(m.swap, next, POP, 260, "back");
      } else void run(m.swap, next, POP, 240, "back");
    });
  });

  // ------------------------------------------------------------------ the control
  const label = (): unknown => {
    const p = phase();
    if (p === "downloading" && val(props.percent) !== false) return h("span", { class: "m-offline-pct" }, `${pct()}%`);
    return h("span", { class: "m-offline-text" }, text(p));
  };
  const attrs = {
    ref: (x: HTMLElement) => {
      btn = x;
      // long press opens the menu (a movement leaves the gesture to the page's scrolling)
      swipeable(x, { holdMs: props.holdMs ?? 500, accept: () => false, onHold: () => { if (val(props.menu) !== false) { held = true; openMenu(); } }, disabled: () => !!val(props.disabled) });
    },
    class: () => cx("m-offline", `m-offline-${variant()}`, `m-offline-${size()}`, `is-${phase()}`),
    "data-phase": phase,
    disabled: () => !!val(props.disabled),
    "aria-haspopup": () => (val(props.menu) === false ? null : "menu"),
    "aria-expanded": () => (val(props.menu) === false ? null : String(menuOn())),
    onClick: press,
    onContextMenu: (e: MouseEvent) => { if (val(props.menu) === false) return; e.preventDefault(); openMenu(); },
  };
  // the control is drawn again only when the variant changes (the ring and glyph move into the new one)
  const control = (): unknown => (variant() === "icon"
    ? h(IconButton, { ...attrs, label: name, title: false, size: () => size(), shape: "round", icon: visual })
    : h(Button, { ...attrs, "aria-label": name, variant: "secondary", size: () => (variant() === "chip" ? "sm" : size()), shape: () => (variant() === "chip" ? "pill" : undefined), icon: visual, children: label }));
  const menu = menuPanel({ anchor: () => btn, open: () => menuOn(), close: closeMenu, items, label: () => L().options ?? t`Download options`, ref: (x) => { panel = x; } });
  return h("span", { ...rest(props, ATTRS), class: () => cx("m-offline-wrap", val(props.class)) }, control, menu) as Element;
}
