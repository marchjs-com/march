// PullToRefresh (march/ui): pull the top of a scroll area down (touch, pen or mouse) past a threshold to run an
// async refresh. An indicator follows the pull — a spinning glyph (default), an arrow that flips at the threshold,
// growing dots, an elastic blob or a progress ring; the motion engine settles and animates it, and a haptic marks the
// threshold. Keyboard users get a Refresh button that appears on focus; the state is announced through a live region.
// The gesture, the settle and the looks are their own module (pull.ts), loaded when the area mounts.
import { signal, onCleanup, getOwner, runWithOwner, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { Button } from "../../actions/button/index.ts";
import "./pull-to-refresh.css";
import type { IconProp } from "../../../icons/types.ts";
import type { Handler } from "../../../core/util.ts";
import type { HapticKind } from "../../../behaviors/haptic/index.ts";

export type PullPhase = "idle" | "pull" | "ready" | "refreshing";
/** The look of the indicator. */
export type PullVariant = "spinner" | "arrow" | "dots" | "blob" | "ring";

export interface PullToRefreshProps {
  /** Runs when released past the threshold; the indicator spins until the returned promise settles (none: a short spin). @tr Eşiğin ötesinde bırakılınca çalışır; gösterge, dönen söz (promise) sonuçlanana dek döner (verilmezse kısa bir dönüş). */
  onRefresh?: Handler<[]> | undefined;
  /** Pull distance (px) that triggers a refresh. Default 72. @tr Yenilemeyi tetikleyen çekme mesafesi (px). Varsayılan 72. */
  threshold?: number | undefined;
  /** Pulling and the Refresh button do nothing. @tr Çekme ve Refresh düğmesi hiçbir şey yapmaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Called on every phase change (idle → pull → ready → refreshing → idle). @tr Her evre değişiminde çağrılır (idle → pull → ready → refreshing → idle). */
  onPhase?: Handler<[phase: PullPhase]> | undefined;
  /** The texts: the three announced states and the keyboard button. Defaults are translated. @tr Metinler: duyurulan üç durum ve klavye düğmesi. Varsayılanlar çevrilir. */
  labels?: { pull?: string; release?: string; refreshing?: string; refresh?: string } | undefined;
  /** The round indicator: true (default), false, or `(phase) => content` drawn inside it (re-run on every phase). @tr Yuvarlak gösterge: true (varsayılan), false ya da içinde çizilen `(phase) => içerik` (her evrede yeniden çalışır). */
  indicator?: boolean | ((phase: PullPhase) => unknown) | undefined;
  /** The indicator's look: spinner (default), arrow (flips at the threshold), dots, blob (elastic drop) or ring (progress). @tr Göstergenin görünümü: spinner (varsayılan), arrow (eşikte döner), dots (noktalar), blob (esneyen damla) ya da ring (ilerleme halkası). */
  variant?: PullVariant | undefined;
  /** Haptic when the pull passes the threshold: true (light, default), false, or a kind (march/behaviors/haptic). @tr Çekme eşiği geçince dokunsal geri bildirim: true (light, varsayılan), false ya da bir tür (march/behaviors/haptic). */
  haptic?: boolean | HapticKind | undefined;
  /** Glyph or node that turns inside the indicator (default: the refresh glyph). @tr Göstergenin içinde dönen glif ya da düğüm (varsayılan: yenile glifi). */
  icon?: IconProp;
  /** Settle (spring back) duration in ms; false or 0 snaps. Default 260. @tr Yerine oturma (yay gibi geri dönme) süresi, ms; false ya da 0 hemen oturur. Varsayılan 260. */
  settle?: number | false | undefined;
  /** The keyboard "Refresh" button that appears on focus (default true). @tr Odaklanınca beliren klavye "Refresh" düğmesi (varsayılan true). */
  refreshButton?: boolean | undefined;
  /** Extra classes on the scroll area. @tr Kaydırma alanına eklenen sınıflar. */
  class?: ClassProp;
  /** The scrolling content. @tr Kayan içerik. */
  children?: unknown;
}


/** What the moving part (pull.ts) works on. */
export interface PullParts {
  props: PullToRefreshProps;
  phase: Signal<PullPhase>;
  setPhase(p: PullPhase): void;
  root: HTMLElement;
  content: HTMLElement;
  ind: HTMLElement | null;
}

/**
 * A scroll area that runs `onRefresh` when its top is pulled down past a threshold (touch, pen or mouse); the
 * indicator spins until the returned promise settles, and a Refresh button on focus serves the keyboard. The element
 * itself scrolls, so give it a height. `<PullToRefresh onRefresh={() => feed.refetch()}>…</PullToRefresh>`
 */
export function PullToRefresh(props: PullToRefreshProps): Element {
  const phase = signal<PullPhase>("idle");
  const own = typeof props.indicator === "function" ? props.indicator : null;
  const c = { props, phase, ind: null, setPhase: (p: PullPhase) => { if (p !== phase.peek()) { phase.set(p); props.onPhase?.(p); } } } as unknown as PullParts;
  const owner = getOwner();
  let gone = false, part: Promise<() => Promise<void>> | undefined;
  onCleanup(() => { gone = true; });
  const load = (): Promise<() => Promise<void>> => (part ??= import("./pull.ts").then((m) => runWithOwner(owner, () => (gone ? async () => {} : m.pull(c)))));
  const status = (): string => {
    const p = phase();
    const l = props.labels;
    return p === "pull" ? l?.pull ?? t`Pull to refresh` : p === "ready" ? l?.release ?? t`Release to refresh` : p === "refreshing" ? l?.refreshing ?? t`Refreshing…` : "";
  };
  return h("div", {
    class: () => cx("m-ptr", (phase() === "pull" || phase() === "ready") && "is-pulling", phase() === "refreshing" && "is-refreshing", phase() === "ready" && "is-ready", val(props.class)),
    "aria-busy": () => (phase() === "refreshing" ? "true" : null),
    ref: (x: HTMLElement) => { c.root = x; void load(); },
  },
  props.indicator !== false && h("div", { class: cx("m-ptr-ind", own && "is-own"), "aria-hidden": "true", ref: (x: HTMLElement) => { c.ind = x; } }, own ? () => own(phase()) : null),
  props.refreshButton !== false && h(Button, { size: "sm", shape: "pill", class: "m-ptr-kbd", disabled: () => !!val(props.disabled) || phase() === "refreshing", onClick: () => { void load().then((run) => run()); } }, () => props.labels?.refresh ?? t`Refresh`),
  h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, status),
  h("div", { class: "m-ptr-content", ref: (x: HTMLElement) => { c.content = x; } }, props.children));
}
