// OfflineBand (march/app): a slim band that slides in when the app loses its connection and, when it comes back,
// turns green with "Back online" for a moment before it leaves. The connection comes from the ViewportManager
// (viewport().online(): one listener for the whole app) unless `online` drives it (a demo, a socket's own state).
// Optional: how many changes wait to be sent ("3 changes will be sent"), a retry button, the edge it sits on (top /
// bottom of the page, or inline where it is written) and its tone. Every text, the icons and the motion can be
// replaced or switched off; a polite live region says what changed.
//
//   <OfflineBand />                                     // top of the page, from the browser's connection
//   <OfflineBand position="bottom" queued={() => outbox.size} onRetry={() => sync()} />
//   <OfflineBand online={$online} position="inline" tone="warn" texts={{ offline: "No connection" }} motion="fade" />
import "./offline-band.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal } from "../../../dom/portal.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { formatCount } from "../../../ui/format.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { viewport } from "../../../managers/viewport/index.ts";
import { Button } from "../../actions/button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { presence, type PresenceFn } from "./presence.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What the band shows: nothing, the offline state, or the short "back online" state. */
export type OfflineBandState = "hidden" | "offline" | "back";
/** Texts of an OfflineBand. `queued` gets the count (default "3 changes will be sent"). */
export interface OfflineBandTexts {
  offline?: string | undefined;
  back?: string | undefined;
  queued?: string | ((count: number) => string) | undefined;
  retry?: string | undefined;
}

export interface OfflineBandProps {
  /** Drive it yourself: true online, false offline (default: the browser's connection, from the ViewportManager). @tr Kendin sür: true çevrimiçi, false çevrimdışı (varsayılan: tarayıcının bağlantısı, ViewportManager'dan). */
  online?: MaybeFn<boolean | undefined>;
  /** Where it sits: "top" (default) or "bottom" edge of the page (or of the nearest OverlayScope), or "inline" where it is written. @tr Yeri: sayfanın (ya da en yakın OverlayScope'un) "top" (varsayılan) ya da "bottom" kenarı, veya yazıldığı yerde "inline". */
  position?: "top" | "bottom" | "inline" | undefined;
  /** Colour of the offline state: "ink" (default, dark), "warn", "danger" or "neutral"; "back online" is always success. @tr Çevrimdışı durumun rengi: "ink" (varsayılan, koyu), "warn", "danger" ya da "neutral"; "yeniden çevrimiçi" hep başarı renginde. */
  tone?: MaybeFn<"ink" | "warn" | "danger" | "neutral" | undefined>;
  /** Changes waiting to be sent: a count (0 hides the line). @tr Gönderilmeyi bekleyen değişiklikler: bir sayı (0 satırı gizler). */
  queued?: MaybeFn<number | null | undefined>;
  /** Adds a retry button that calls it; a returned promise keeps the button busy. @tr Bunu çağıran bir yeniden dene düğmesi ekler; dönen söz bitene dek düğme meşgul görünür. */
  onRetry?: (() => unknown) | undefined;
  /** Own texts: offline, back, queued (text or `(n) => text`), retry. @tr Kendi metinlerin: offline, back, queued (metin ya da `(n) => metin`), retry. */
  texts?: MaybeFn<OfflineBandTexts | undefined>;
  /** How long "back online" stays (ms, default 2400); 0 leaves at once. @tr "Yeniden çevrimiçi" durumunun kalma süresi (ms, varsayılan 2400); 0 hemen gider. */
  backFor?: number | undefined;
  /** The offline icon (default: a crossed-out signal), `false` none. @tr Çevrimdışı ikonu (varsayılan: üstü çizili sinyal), `false` yok. */
  icon?: IconProp;
  /** The "back online" icon (default: a check), `false` none. @tr "Yeniden çevrimiçi" ikonu (varsayılan: onay işareti), `false` yok. */
  backIcon?: IconProp;
  /** How it comes and goes: "slide" (default, from its edge), "fade", "none" / false, or `(el, shown) => …`. @tr Nasıl gelip gider: "slide" (varsayılan, kenarından), "fade", "none" / false ya da `(el, shown) => …`. */
  motion?: "slide" | "fade" | "none" | false | PresenceFn | undefined;
  /** Called when what it shows changes ("offline", "back", "hidden"). @tr Gösterdiği değişince çağrılır ("offline", "back", "hidden"). */
  onChange?: Handler<[state: OfflineBandState]> | undefined;
  /** Extra classes on the band. @tr Banda eklenen sınıflar. */
  class?: ClassProp;
}

/** A crossed-out signal (drawn for March). */
const signalOff = /* @__PURE__ */ defineIcon("signal-off", ["M12 19.5h.01", "M8.6 15.9a4.8 4.8 0 0 1 6.8 0", "M5.2 12.5a9.6 9.6 0 0 1 7.3-2.8", "M18.8 12.5a9.6 9.6 0 0 0-1.9-1.5", "M2 9a14.2 14.2 0 0 1 5.6-3.3", "M22 9a14.2 14.2 0 0 0-8.7-3.9", "M3 3l18 18"]);

// where it comes from: its own edge (top falls in, bottom rises), inline drops a little
const FROM: Record<string, string> = { top: "translateY(-110%)", bottom: "translateY(110%)", inline: "translateY(-8px) scale(.98)" };

/** `<OfflineBand />`, `<OfflineBand position="bottom" queued={() => n} onRetry={sync} />`, `<OfflineBand online={$on} position="inline" />` */
export function OfflineBand(props: OfflineBandProps): unknown {
  const pos = props.position ?? "top";
  // the ViewportManager is asked only when the app does not drive the band (it listens once for the whole app)
  const online = (): boolean => (props.online !== undefined ? val(props.online) !== false : viewport().online());
  const state = signal<OfflineBandState>(untrack(online) ? "hidden" : "offline");
  effect(() => {
    const on = online();
    untrack(() => {
      const now = state.peek();
      const next: OfflineBandState = !on ? "offline" : now === "offline" && (props.backFor ?? 2400) > 0 ? "back" : now === "back" ? "back" : "hidden";
      if (next !== now) { state.set(next); props.onChange?.(next); }
      // the "back online" moment ends by itself; going offline again (this effect running again) clears the timer
      if (next === "back") later(() => { if (state.peek() === "back") { state.set("hidden"); props.onChange?.("hidden"); } }, props.backFor ?? 2400);
    });
  });

  const text = (k: keyof OfflineBandTexts): unknown => val(props.texts)?.[k];
  const offlineText = (): string => (text("offline") as string | undefined) ?? t`You are offline`;
  const backText = (): string => (text("back") as string | undefined) ?? t`Back online`;
  const queuedText = (): string | null => {
    const n = Number(val(props.queued) ?? 0);
    if (!(n > 0)) return null;
    const own = text("queued");
    if (typeof own === "function") return (own as (n: number) => string)(n);
    if (typeof own === "string") return own;
    return n === 1 ? t`1 change will be sent` : t`${formatCount(n, "full")} changes will be sent`;
  };

  const busy = signal(false);
  const retry = (): void => {
    const r = props.onRetry?.();
    if (r && typeof (r as Promise<unknown>).then === "function") { busy.set(true); void (r as Promise<unknown>).then(() => busy.set(false), () => busy.set(false)); }
  };

  const isBack = (): boolean => state() === "back";
  const label = h("span", { class: "m-offline-band-text" }, () => (isBack() ? backText() : offlineText())) as HTMLElement;
  const fill = h("span", { class: "m-offline-band-fill", "aria-hidden": "true" }) as HTMLElement;
  const band = h("div", {
    class: () => cx("m-offline-band", `m-offline-band-${pos}`, `m-offline-band-${val(props.tone) ?? "ink"}`, val(props.class)),
    "data-state": state,
  },
  fill,
  h("span", { class: "m-offline-band-icon", "aria-hidden": "true" }, () => (isBack()
    ? ownIcon(props.backIcon, check, "m-offline-band-glyph")
    : [ownIcon(props.icon, signalOff, "m-offline-band-glyph"), h(StatusDot, { tone: "warn", size: "xs", class: "m-offline-band-dot", pulse: () => (typeof props.motion !== "function" && still(props.motion) ? false : "ring") })])),
  label,
  () => { const q = isBack() ? null : queuedText(); return q == null ? null : h("span", { class: "m-offline-band-queued" }, q); },
  () => (props.onRetry && !isBack() ? h(Button, { size: "sm", variant: "ghost", class: "m-offline-band-retry", loading: busy, onClick: retry }, () => (text("retry") as string | undefined) ?? t`Retry`) : null)) as HTMLElement;

  // offline ⇄ back: the success colour wipes across from the start edge, the new line rises in
  let first = true;
  effect(() => {
    const back = isBack();
    if (first) { first = false; return; }
    untrack(() => {
      if (typeof props.motion === "function" || still(props.motion)) return;
      play(fill, back ? [{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: back ? 520 : 240, easing: back ? "expo" : "out", fill: "backwards" });
      play(label, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "out", fill: "backwards" });
    });
  });

  const there = presence(() => state() !== "hidden", () => band, {
    motion: () => props.motion ?? "slide",
    frames: (m) => [{ opacity: 0, transform: m === "fade" ? "none" : FROM[pos]! }, { opacity: 1, transform: "none" }],
  });
  const announce = (): string => {
    const s = state();
    if (s === "hidden") return "";
    if (s === "back") return backText();
    const q = queuedText();
    return q ? `${offlineText()}. ${q}` : offlineText();
  };
  return [
    pos === "inline" ? () => (there() ? band : null) : () => (there() ? h(Portal, { layer: "toast", children: band }) : null),
    h(LiveStatus, { visible: false, class: "m-offline-band-live", text: announce }),
  ];
}
