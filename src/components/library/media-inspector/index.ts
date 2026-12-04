// MediaInspector (march/library): the "stats" panel of a playing <video> / <audio> or a MediaPlayer. A header with the codec
// chip, the resolution and the live frame rate; tiles of numbers (they roll as they change); live graphs of the buffer,
// the bitrate, dropped frames and the audio latency (they glide on as samples come); the buffered ranges as a bar under
// the playhead; Copy as JSON. `variant="overlay"` is the translucent layer over the video ("stats for nerds"), shown
// and hidden with a key (Shift+I). The numbers come from mediaStats (march/media-tools/stats). `mediaPanel(video)` is
// the same inspector as a section of the Debugger (`<Debugger panels={[mediaPanel(video)]} />`).
import "./media-inspector.css";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import tr from "./tr.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { formatCount, formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { hotkeys } from "../../../managers/hotkey/index.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { mediaStats, isMediaElement, type MediaSource, type MediaStats, type MediaStatsOptions, type MediaStatsSnapshot } from "../../../media-tools/stats.ts";
import { StatTile } from "../../data/stat-tile/index.ts";
import { Sparkline } from "../../data/sparkline/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import type { Handler } from "../../../core/util.ts";

export { mediaStats, describeType, mediaElementOf, isMediaElement } from "../../../media-tools/stats.ts";
export type { MediaStats, MediaStatsOptions, MediaStatsSnapshot, MediaSource } from "../../../media-tools/stats.ts";

messages("tr", tr);

/** A tile of the grid. */
export type MediaInspectorField = "resolution" | "rendered" | "codec" | "container" | "bitrate" | "fps" | "frames" | "buffer" | "rate" | "time" | "network" | "ready" | "stalls" | "latency" | "volume";
/** A live graph. */
export type MediaInspectorGraph = "buffer" | "bitrate" | "fps" | "dropped" | "latency";

/** The inspector's texts (each defaults to an English text, translated). */
export interface MediaInspectorLabels {
  title: string; resolution: string; rendered: string; codec: string; container: string; bitrate: string; estimate: string; fps: string; frames: string;
  buffer: string; rate: string; time: string; network: string; ready: string; stalls: string; latency: string; volume: string; dropped: string;
  na: string; muted: string; copy: string; close: string; noMedia: string; ranges: string; rangesText: string;
  empty: string; idle: string; loading: string; noSource: string; nothing: string; metadata: string; currentData: string; futureData: string; enoughData: string;
}
const LABELS: MediaInspectorLabels = {
  title: "Media stats", resolution: "Resolution", rendered: "Drawn at", codec: "Codec", container: "Container", bitrate: "Bitrate", estimate: "estimate",
  fps: "Frames/s", frames: "Dropped / total", buffer: "Buffer ahead", rate: "Speed", time: "Time", network: "Network", ready: "Ready", stalls: "Stalls",
  latency: "Audio latency", volume: "Volume", dropped: "Dropped frames", na: "n/a", muted: "muted", copy: "Copy as JSON", close: "Close", noMedia: "No media",
  ranges: "Buffered", rangesText: "Buffered {ranges} of {total}", empty: "empty", idle: "idle", loading: "loading", noSource: "no source", nothing: "nothing",
  metadata: "metadata", currentData: "current frame", futureData: "next frames", enoughData: "enough",
};
const STATE_LABEL: Record<string, keyof MediaInspectorLabels> = {
  empty: "empty", idle: "idle", loading: "loading", "no-source": "noSource", nothing: "nothing", metadata: "metadata",
  "current-data": "currentData", "future-data": "futureData", "enough-data": "enoughData",
};

/** The tiles shown by default, in order (codec and container are in the header chips). */
export const MEDIA_INSPECTOR_FIELDS: readonly MediaInspectorField[] = ["resolution", "rendered", "bitrate", "fps", "frames", "buffer", "rate", "time", "network", "ready", "stalls", "latency", "volume"];
/** The live graphs shown when `graphs` is true, in order. */
export const MEDIA_INSPECTOR_GRAPHS: readonly MediaInspectorGraph[] = ["buffer", "bitrate", "dropped", "latency"];

export interface MediaInspectorProps {
  /** The media to inspect: a `<video>` / `<audio>`, a MediaPlayer (anything with `element()`), or a function giving one. @tr İncelenen medya: bir `<video>` / `<audio>`, bir MediaPlayer (`element()` olan her şey) ya da birini veren bir fonksiyon. */
  media?: MaybeFn<MediaSource>;
  /** Stats you already sample (`mediaStats(video)`): the inspector shows them instead of sampling its own. @tr Zaten örneklediğin istatistikler (`mediaStats(video)`): denetçi kendi örneklemesi yerine bunları gösterir. */
  stats?: MediaStats | undefined;
  /** ms between samples (default 250). @tr Örnekler arası ms (varsayılan 250). */
  interval?: number | undefined;
  /** What the sampler needs to know: `type` (MIME type), `bytes` (file size), `audioContext`, `describe`, `history`. @tr Örnekleyicinin bilmesi gerekenler: `type` (MIME türü), `bytes` (dosya boyutu), `audioContext`, `describe`, `history`. */
  sampler?: Omit<MediaStatsOptions, "interval"> | undefined;
  /** "panel" (default: a card beside the player) or "overlay" (a translucent layer over the video; its parent must be positioned). @tr "panel" (varsayılan: oynatıcının yanında bir kart) ya da "overlay" (videonun üstünde yarı saydam katman; ebeveyni konumlandırılmış olmalı). */
  variant?: MaybeFn<"panel" | "overlay" | undefined>;
  /** Overlay: the key that shows and hides it (default "shift+i"; false: none). @tr Overlay: onu gösterip gizleyen tuş (varsayılan "shift+i"; false: yok). */
  hotkey?: string | false | undefined;
  /** Overlay: shown (default true; the key and the close button toggle it). @tr Overlay: görünür (varsayılan true; tuş ve kapat düğmesi değiştirir). */
  open?: MaybeFn<boolean | undefined>;
  /** Overlay: it was shown or hidden. @tr Overlay: gösterildi ya da gizlendi. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** The tiles, in this order (default: resolution, rendered, bitrate, fps, frames, buffer, rate, time, network, ready, stalls, latency, volume). @tr Karolar, bu sırayla (varsayılan: resolution, rendered, bitrate, fps, frames, buffer, rate, time, network, ready, stalls, latency, volume). */
  fields?: MaybeFn<readonly MediaInspectorField[] | undefined>;
  /** The live graphs, in this order (default: buffer, bitrate, dropped, latency; false: none). @tr Canlı grafikler, bu sırayla (varsayılan: buffer, bitrate, dropped, latency; false: hiçbiri). */
  graphs?: MaybeFn<readonly MediaInspectorGraph[] | false | undefined>;
  /** The header with the codec chip, resolution and frame rate (default true). @tr Kodek çipi, çözünürlük ve kare hızıyla başlık (varsayılan true). */
  header?: MaybeFn<boolean | undefined>;
  /** The buffered ranges under the playhead (default true). @tr Oynatma başlığının altındaki arabellek aralıkları (varsayılan true). */
  ranges?: MaybeFn<boolean | undefined>;
  /** The Copy as JSON button (default true). @tr JSON olarak kopyala düğmesi (varsayılan true). */
  copy?: MaybeFn<boolean | undefined>;
  /** Motion: numbers roll and graphs glide (default true; false: they change at once, as with reduced motion). @tr Hareket: sayılar yuvarlanır, grafikler kayar (varsayılan true; false: azaltılmış harekette olduğu gibi hemen değişir). */
  motion?: MaybeFn<boolean | undefined>;
  /** Your texts. @tr Kendi metinlerin. */
  labels?: Partial<MediaInspectorLabels> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const fill = (s: string, vars: Record<string, string>): string => s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
const dec = (n: number, d = 1): string => formatCount(n, { decimals: d });
/** "2.40 Mb/s" / "640 kb/s" from bits per second. */
export const formatBitrate = (bps: number): string => (bps >= 1e6 ? `${dec(bps / 1e6, 2)} Mb/s` : `${formatCount(Math.round(bps / 1e3), "full")} kb/s`);

/** `<MediaInspector media={video} />`, `<MediaInspector media={player} variant="overlay" />` */
export function MediaInspector(props: MediaInspectorProps): Element {
  const L = (k: keyof MediaInspectorLabels): string => props.labels?.[k] ?? t(LABELS[k]);
  const m0 = untrack(() => props.media);
  // a player is followed as itself (its events re-attach the stats); anything else is read through val()
  const s: MediaStats = props.stats ?? mediaStats(m0 && typeof m0 === "object" && !isMediaElement(m0) ? (m0 as MediaSource) : () => val(props.media) as MediaSource,
    { ...props.sampler, interval: props.interval ?? 250 });
  const interval = props.interval ?? 250;
  const overlay = (): boolean => val(props.variant) === "overlay";
  const moving = (): boolean => !still(props.motion);

  // overlay: shown / hidden by the key and the close button, or by `open`
  const opened = signal(untrack(() => val(props.open)) ?? true);
  effect(() => { const o = val(props.open); if (o != null) untrack(() => opened.set(o)); });
  const setOpen = (o: boolean): void => { opened.set(o); props.onOpenChange?.(o); };
  if (props.hotkey !== false) hotkeys.bind(props.hotkey ?? "shift+i", () => setOpen(!opened.peek()), { description: () => L("title"), group: () => L("title"), when: overlay });

  const na = (): string => L("na");
  const isVideo = computed(() => s.now().kind === "video");
  // a number that rolls (CountRoll); drawn again only when it comes or goes, so it rolls between samples
  const roll = (value: () => number | null, text: (n: number) => string): unknown => {
    const has = computed(() => value() != null);
    return () => (has() ? untrack(() => h(CountRoll, { value: () => value() ?? 0, formatter: text, spoken: text, roll: moving, duration: Math.min(320, interval) })) : na());
  };
  const stateName = (k: string): string => L(STATE_LABEL[k] ?? "na");
  const VALUES: Record<MediaInspectorField, () => unknown> = {
    resolution: () => () => s.resolution() || na(),
    rendered: () => () => s.rendered() || na(),
    codec: () => () => s.codec() || na(),
    container: () => () => s.container() || na(),
    bitrate: () => roll(() => (s.bitrate() == null ? null : s.bitrate()! / 1e3), (n) => `≈ ${formatBitrate(n * 1e3)}`),
    fps: () => roll(s.fps, (n) => dec(n)),
    frames: () => () => `${formatCount(s.droppedFrames(), "full")} / ${formatCount(s.totalFrames(), "full")}`,
    buffer: () => roll(s.bufferAhead, (n) => `${dec(n)} s`),
    rate: () => () => `${dec(s.playbackRate(), 2).replace(/[.,]?0+$/, "")}×`,
    time: () => () => `${formatDuration(s.currentTime() * 1000)} / ${formatDuration(s.duration() * 1000)}`,
    network: () => () => stateName(s.networkState()),
    ready: () => () => stateName(s.readyState()),
    stalls: () => roll(s.stalls, (n) => formatCount(n, "full")),
    latency: () => roll(() => (s.audioLatency() == null ? null : s.audioLatency()! * 1000), (n) => `${dec(n)} ms`),
    volume: () => () => (s.muted() ? L("muted") : `${Math.round(s.volume() * 100)}%`),
  };
  const HINTS: Partial<Record<MediaInspectorField, () => string | null>> = {
    bitrate: () => (s.bitrate() == null ? null : L("estimate")),
  };
  const tile = (k: MediaInspectorField): unknown => h(StatTile, {
    class: `m-minsp-tile is-${k}`, size: "sm", variant: "tile", align: "start", order: "label",
    label: () => L(k), value: VALUES[k](), hint: HINTS[k] ? () => HINTS[k]!() : undefined, "data-field": k,
  });
  const tiles = (): unknown => {
    const f = val(props.fields), list: readonly MediaInspectorField[] = Array.isArray(f) ? f : MEDIA_INSPECTOR_FIELDS;
    return untrack(() => h("div", { class: "m-minsp-tiles" }, list.filter((k) => VALUES[k]).map(tile)));
  };

  // a live graph: the last samples as a sparkline that glides one step left with every sample
  const SERIES: Record<MediaInspectorGraph, { data: () => (number | null)[]; label: keyof MediaInspectorLabels; now: () => string; color: number }> = {
    buffer: { data: s.history.buffer, label: "buffer", now: () => `${dec(s.bufferAhead())} s`, color: 0 },
    bitrate: { data: s.history.bitrate, label: "bitrate", now: () => (s.bitrate() == null ? na() : formatBitrate(s.bitrate()!)), color: 1 },
    fps: { data: s.history.fps, label: "fps", now: () => (s.fps() == null ? na() : dec(s.fps()!)), color: 2 },
    dropped: { data: s.history.dropped, label: "dropped", now: () => formatCount(s.droppedFrames(), "full"), color: 3 },
    latency: { data: s.history.latency, label: "latency", now: () => (s.audioLatency() == null ? na() : `${dec(s.audioLatency()! * 1000)} ms`), color: 4 },
  };
  const graph = (k: MediaInspectorGraph): unknown => {
    const g = SERIES[k];
    const wrap = h("div", { class: "m-minsp-spark" }, h(Sparkline, { data: g.data, area: true, width: 160, height: 36, color: g.color, title: () => L(g.label) })) as HTMLElement;
    effect(() => {
      const n = g.data().length;
      untrack(() => { if (moving() && wrap.isConnected && n > 1) play(wrap, { transform: [`translateX(${100 / (n - 1)}%)`, "translateX(0)"] }, { duration: interval, easing: "linear" }); });
    });
    return h("figure", { class: `m-minsp-graph is-${k}` },
      h("figcaption", { class: "m-minsp-graph-head" }, h("span", { class: "m-minsp-graph-label" }, () => L(g.label)), h("span", { class: "m-minsp-graph-now" }, g.now)),
      wrap);
  };
  const graphs = (): unknown => {
    const list = val(props.graphs);
    if (list === false) return null;
    return untrack(() => h("div", { class: "m-minsp-graphs" }, ((Array.isArray(list) ? list : MEDIA_INSPECTOR_GRAPHS) as readonly MediaInspectorGraph[]).filter((k) => SERIES[k]).map(graph)));
  };

  // the buffered ranges as a bar, the playhead over it
  const pct = (x: number, d: number): string => `${Math.max(0, Math.min(100, d ? (x / d) * 100 : 0))}%`;
  const rangesText = (): string => {
    const n: MediaStatsSnapshot = s.now(), d = n.duration;
    const r = n.buffered.map(([a, b]) => `${formatDuration(a * 1000)}–${formatDuration(b * 1000)}`).join(", ");
    return fill(L("rangesText"), { ranges: r || "0:00", total: formatDuration(d * 1000) });
  };
  const ranges = (): unknown => (val(props.ranges) === false ? null : h("div", { class: "m-minsp-ranges", role: "img", "aria-label": rangesText },
    h("span", { class: "m-minsp-ranges-label", "aria-hidden": "true" }, () => L("ranges")),
    h("div", { class: "m-minsp-track", "aria-hidden": "true" },
      () => { const d = s.duration(); return s.buffered().map(([a, b]) => h("span", { class: "m-minsp-range", style: { insetInlineStart: pct(a, d), inlineSize: pct(b - a, d) } })); },
      h("span", { class: "m-minsp-head", style: () => ({ insetInlineStart: pct(s.currentTime(), s.duration()) }) }))));

  const head = (): unknown => (val(props.header) === false ? null : h("header", { class: "m-minsp-head-row" },
    h("span", { class: "m-minsp-title" }, () => L("title")),
    () => (s.codec() || s.container() ? h(Badge, { tone: "info", class: "m-minsp-codec", ariaLabel: () => `${L("codec")}: ${[s.codec(), s.container()].filter(Boolean).join(", ")}` }, () => [s.codec(), s.container()].filter(Boolean).join(" · ")) : null),
    h("span", { class: "m-minsp-res" }, () => s.resolution()),
    () => (isVideo() ? untrack(() => h("span", { class: "m-minsp-fps" }, roll(s.fps, (n) => `${dec(n, 0)} fps`))) : null),
    h("span", { class: "m-minsp-tools" },
      () => (val(props.copy) === false ? null : h(CopyButton, { iconOnly: true, class: "m-minsp-copy", label: () => L("copy"), text: () => JSON.stringify(s.snapshot(), null, 2) })),
      () => (overlay() ? h(IconButton, { icon: xIcon, label: () => L("close"), size: "xs", variant: "ghost", class: "m-minsp-close", onClick: () => setOpen(false) }) : null))));

  return h("section", {
    class: () => cx("m-minsp", overlay() ? "is-overlay" : "is-panel", val(props.class)), "aria-label": () => L("title"),
    hidden: () => overlay() && !opened(),
  },
  head,
  () => (s.element() ? null : h("p", { class: "m-minsp-empty" }, L("noMedia"))),
  tiles, ranges, graphs) as Element;
}

/** A Debugger section (`panels` prop): the inspector of a media element or player. */
export interface MediaPanel { id: string; title: string | (() => string); body: () => unknown; count?: () => number }
/**
 * The inspector as a Debugger section: `<Debugger panels={[mediaPanel(video)]} sections={["media", "output"]} />`.
 * `opts`: the inspector's props (`fields`, `graphs`, `labels`…), plus `id` (default "media") and `title`.
 */
export function mediaPanel(media: MaybeFn<MediaSource>, opts: Omit<MediaInspectorProps, "media" | "variant"> & { id?: string; title?: string | (() => string) } = {}): MediaPanel {
  const { id, title, ...rest } = opts;
  return { id: id ?? "media", title: title ?? (() => t("Media")), body: () => h(MediaInspector, { ...rest, media, variant: "panel", class: cx("m-minsp-in-debugger", val(rest.class)) }) };
}
