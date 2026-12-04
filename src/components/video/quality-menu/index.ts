// QualityMenu (march/video): the quality picker of a video player. A gear button (inverse over video) opens a Menu of
// the sources, highest first, each tagged HD (720p+) or 4K (2160p+), plus "Auto (720p)" that names what auto would
// play now: `pickQuality` takes the highest source whose bitrate fits ~80 % of the measured downlink, and the lowest
// on Save-Data or a 2g connection. With a `player` a choice also loads that source and keeps the time and play state.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop sources [{src,height,label,bitrate}], value, auto, network, player, labels
//   STATE value ("auto" | index)
//   DERIVE auto pick = pickQuality(sources, network)   [device().network()]
//   COMPOSE Menu (IconButton trigger), Badge (HD / 4K)
//   TRANSLATE text
//   EMIT change ; player.load keeps time + play state   REACT auto pick changes → load (with a player)
import "./quality-menu.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { device } from "../../../managers/device/index.ts";
import { settings } from "../../../icons/glyphs/settings.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Badge } from "../../data/badge/index.ts";
import type { Handler } from "../../../core/util.ts";
import type { MediaPlayer, VideoHandle } from "../../../av/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One rendition of the video. @tr Videonun bir sürümü. */
export interface QualitySource {
  /** Its URL. @tr URL'si. */
  src: string;
  /** Frame height in pixels (720, 1080, 2160…). @tr Kare yüksekliği (piksel: 720, 1080, 2160…). */
  height?: number | undefined;
  /** Own name (default "1080p"). @tr Kendi adı (varsayılan "1080p"). */
  label?: string | undefined;
  /** Bits per second it needs (estimated from the height when missing). @tr Gereken saniyedeki bit (yoksa yükseklikten tahmin edilir). */
  bitrate?: number | undefined;
}

/** What the network says (navigator.connection's fields). @tr Ağın söyledikleri (navigator.connection alanları). */
export interface NetworkHint {
  /** Measured downlink in Mbps. @tr Ölçülen indirme hızı (Mbps). */
  downlink?: number | null | undefined;
  /** The user asked to save data. @tr Kullanıcı veri tasarrufu istedi. */
  saveData?: boolean | undefined;
  /** "slow-2g", "2g", "3g", "4g". @tr "slow-2g", "2g", "3g", "4g". */
  effectiveType?: string | undefined;
}

export type QualityValue = number | "auto";

/** Every visible text. @tr Görünen her metin. */
export interface QualityMenuLabels {
  /** Name of the button and the menu. @tr Düğmenin ve menünün adı. */
  quality?: string;
  /** The Auto entry with the source it would play. @tr Oynatacağı kaynakla Otomatik girdisi. */
  auto?: (label: string) => string;
  /** HD tag. @tr HD etiketi. */
  hd?: string;
  /** 4K tag. @tr 4K etiketi. */
  uhd?: string;
}

export interface QualityMenuProps {
  /** The renditions. @tr Sürümler. */
  sources: MaybeFn<readonly QualitySource[]>;
  /** The chosen one: an index into `sources` or "auto" (default "auto", or the highest without `auto`). @tr Seçilen: `sources` içindeki sıra ya da "auto" (varsayılan "auto"; `auto` yoksa en yükseği). */
  value?: MaybeFn<QualityValue | null | undefined>;
  /** Called with the choice and the source that plays. @tr Seçimle ve oynayacak kaynakla çağrılır. */
  onChange?: Handler<[value: QualityValue, source: QualitySource]> | undefined;
  /** Offer "Auto (720p)". Default true. @tr "Otomatik (720p)" sun. Varsayılan true. */
  auto?: MaybeFn<boolean | undefined>;
  /** The network (accessor; default the DeviceManager's navigator.connection). @tr Ağ (erişimci; varsayılan DeviceManager'ın navigator.connection'ı). */
  network?: (() => NetworkHint | null | undefined) | undefined;
  /** The player: a choice loads that source and keeps the time and play state. @tr Oynatıcı: seçim o kaynağı yükler, zamanı ve oynatma durumunu korur. */
  player?: MediaPlayer | undefined;
  /** The HD / 4K tags. Default true. @tr HD / 4K etiketleri. Varsayılan true. */
  tags?: MaybeFn<boolean | undefined>;
  /** Light trigger for over video. Default true. @tr Video üstü için açık renk tetikleyici. Varsayılan true. */
  inverse?: MaybeFn<boolean | undefined>;
  /** The trigger's icon (default a gear with the playing HD / 4K tag). @tr Tetikleyicinin ikonu (varsayılan oynayanın HD / 4K etiketli bir dişli). */
  icon?: unknown;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: QualityMenuLabels | undefined;
  /** Extra class on the trigger. @tr Tetikleyiciye eklenen sınıf. */
  class?: ClassProp;
}

// what a height usually needs (Mbps) when the source does not say
const NEED: readonly [number, number][] = [[2160, 16], [1440, 9], [1080, 5], [720, 2.8], [480, 1.2], [360, 0.7], [0, 0.4]];
const mbps = (s: QualitySource): number => (s.bitrate != null ? s.bitrate / 1e6 : (NEED.find(([hgt]) => (s.height ?? 0) >= hgt) as [number, number])[1]);

/**
 * The index of the source to play on this network: the highest whose bitrate fits ~80 % of the downlink; the lowest on
 * Save-Data or a 2g / slow-2g connection; the highest when nothing is known. -1 when there is no source.
 * @tr Bu ağda oynatılacak kaynağın sırası.
 */
export function pickQuality(sources: readonly QualitySource[], network?: NetworkHint | null): number {
  if (!sources.length) return -1;
  const order = sources.map((s, i) => i).sort((a, b) => ((sources[a] as QualitySource).height ?? 0) - ((sources[b] as QualitySource).height ?? 0));
  const lowest = order[0] as number, highest = order[order.length - 1] as number;
  const n = network ?? {};
  if (n.saveData || n.effectiveType === "2g" || n.effectiveType === "slow-2g") return lowest;
  const budget = n.downlink != null && n.downlink > 0 ? n.downlink * 0.8 : n.effectiveType === "3g" ? 1.5 : null;
  if (budget == null) return highest;
  for (let k = order.length - 1; k >= 0; k--) if (mbps(sources[order[k] as number] as QualitySource) <= budget) return order[k] as number;
  return lowest;
}

const nameOf = (s: QualitySource): string => s.label ?? (s.height ? `${s.height}p` : s.src.split("/").pop() ?? s.src);

/** `<QualityMenu sources={[{ src: "a-1080.mp4", height: 1080 }, { src: "a-480.mp4", height: 480 }]} player={player} />` */
export function QualityMenu(props: QualityMenuProps): unknown {
  const L = (): QualityMenuLabels => props.labels ?? {};
  const sources = (): readonly QualitySource[] => val(props.sources) ?? [];
  const hasAuto = (): boolean => val(props.auto) !== false;
  const network = (): NetworkHint | null => {
    if (props.network) return props.network() ?? null;
    try { const n = device().network(); return { downlink: n.downlink, saveData: n.saveData, effectiveType: n.effectiveType }; } catch { return null; }
  };
  const autoPick = computed(() => pickQuality(sources(), network()));
  const initial = (): QualityValue => val(props.value) ?? (hasAuto() ? "auto" : pickQuality(sources(), null));
  const value = signal<QualityValue>(untrack(initial));
  effect(() => { const v = val(props.value); if (v != null) untrack(() => value.set(v)); });
  // the index that plays now
  const playing = (): number => { const v = value(); return v === "auto" ? autoPick() : v; };

  // a new source in the player: same item, same time, same play state
  const load = (src: string): void => {
    const p = props.player;
    if (!p) return;
    // a VideoPlayer handle switches its own sources (same time, same play state): one switching path, not two
    const vh = p as Partial<VideoHandle>;
    const k = typeof vh.setSource === "function" ? vh.sources?.().findIndex((x) => x.src === src) ?? -1 : -1;
    if (k >= 0) { if (vh.source?.() !== k) vh.setSource!(k); return; }
    const item = p.item();
    if (item?.src === src) return;
    const at = p.time(), was = p.playing();
    const off = p.on("loadedmetadata", () => { off(); if (at > 0) p.seek(at); if (was) p.play().catch(() => {}); });
    p.load({ ...(item ?? {}), src });
  };
  const choose = (v: QualityValue): void => {
    value.set(v);
    const i = v === "auto" ? autoPick() : v, s = sources()[i];
    if (!s) return;
    load(s.src);
    props.onChange?.(v, s);
  };
  // on Auto, a changed network moves to the new pick (after the first run: mounting never reloads)
  let first = true;
  effect(() => {
    const i = autoPick(), auto = value() === "auto";
    if (first) { first = false; return; }
    const s = sources()[i];
    if (auto && s) untrack(() => { load(s.src); props.onChange?.("auto", s); });
  });

  const tagOf = (s: QualitySource | undefined): string | null => {
    const hgt = s?.height ?? 0;
    return hgt >= 2160 ? L().uhd ?? "4K" : hgt >= 720 ? L().hd ?? "HD" : null;
  };
  const tagNode = (s: QualitySource | undefined): unknown => {
    const x = val(props.tags) === false ? null : tagOf(s);
    return x ? h(Badge, { class: "m-qm-tag", size: "xs", tone: (s?.height ?? 0) >= 2160 ? "warn" : "info", children: x }) : null;
  };
  // a row's title: the name and its tag (Menu draws a title node as it is)
  const title = (text: string, s: QualitySource | undefined): string =>
    h("span", { class: "m-qm-label" }, h("span", { class: "m-qm-name" }, text), tagNode(s)) as unknown as string;

  const items = (): MenuItem[] => {
    const all = sources();
    const order = all.map((s, i) => i).sort((a, b) => ((all[b] as QualitySource).height ?? 0) - ((all[a] as QualitySource).height ?? 0));
    const rows: MenuItem[] = order.map((i) => ({
      label: () => title(nameOf(all[i] as QualitySource), all[i]), radio: true, checked: () => value() === i, onSelect: () => choose(i),
    }));
    if (hasAuto() && all.length) {
      rows.unshift({
        label: () => { const s = all[autoPick()]; const n = s ? nameOf(s) : ""; return title(L().auto?.(n) ?? t`Auto (${n})`, undefined); },
        radio: true, checked: () => value() === "auto", onSelect: () => choose("auto"),
      }, "-");
    }
    return rows;
  };

  const trigger = props.icon ?? h("span", { class: "m-qm-glyph" }, glyph(settings, "m-svg m-qm-gear"),
    () => { const x = val(props.tags) === false ? null : tagOf(sources()[playing()]); return x ? h("span", { class: "m-qm-badge", "aria-hidden": "true" }, x) : null; });

  return h(Menu, {
    label: () => L().quality ?? t`Quality`, icon: trigger, items, placement: "top-end", panelClass: "m-qm-panel",
    class: () => cx("m-qm", val(props.inverse) !== false && "m-icon-btn-inverse", val(props.class)),
  });
}
