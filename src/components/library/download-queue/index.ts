// DownloadQueue (march/library): the offline library of the OfflineManager — running downloads first (progress, speed,
// time left, pause / resume / cancel / retry), then the saved media (poster, size, remove, open), sorted by date, name
// or size; a quota bar (media saved, storage used and free) with a "persisted" badge or a Make persistent button, and
// an empty state. Each line is a TransferRow (march/feedback), the same row UploadQueue uses. Folder:
// src/components/library/download-queue/.
//
//   <DownloadQueue onOpen={(item) => player.play(item.url)} />
//   <DownloadQueue group="Season 1" sort="name" quota={false} labels={{ title: "Episodes on this device" }} />
import "./download-queue.css";
import { signal, computed, effect, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, rest, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { ownPart } from "../../../ui/parts.ts";
import { offline, offlineManager, type OfflineManager, type DownloadTask, type SavedMedia, type OfflineQuota } from "../../../managers/offline/index.ts";
import { TransferRow, type TransferLike, type TransferRowProps } from "../../feedback/transfer-row/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { shieldCheck } from "../../../icons/glyphs/shieldCheck.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** How saved items are ordered. */
export type DownloadSort = "newest" | "oldest" | "name" | "size";

/** Texts of a DownloadQueue (each default is the built-in, translated text). */
export interface DownloadQueueLabels {
  title?: string; downloading?: string; saved?: string; sort?: string;
  newest?: string; oldest?: string; name?: string; size?: string;
  /** "1.2 GB of media · 3.4 GB free" */
  quota?: (media: string, free: string, used: string, total: string) => string;
  persisted?: string; persist?: string; persistHint?: string;
  emptyTitle?: string; empty?: string;
  clear?: string;
  /** "Play {name}" on the poster of a saved item (with onOpen). */
  open?: (name: string) => string;
  /** "3 saved · 1 downloading" */
  count?: (saved: number, running: number) => string;
}

export interface DownloadQueueProps {
  /** The OfflineManager (default the app's `offline()`). @tr OfflineManager (varsayılan uygulamanın `offline()`'ı). */
  manager?: OfflineManager | undefined;
  /** Only this group (series, playlist). @tr Yalnız bu grup (dizi, çalma listesi). */
  group?: MaybeFn<string | undefined>;
  /** Order of the saved items: newest (default), oldest, name, size. A signal keeps it in sync. @tr Kayıtlıların sırası: newest (varsayılan), oldest, name, size. Sinyal verilirse eşlenir. */
  sort?: DownloadSort | Signal<DownloadSort> | undefined;
  /** The sort control: `false` hides it. @tr Sıralama denetimi: `false` gizler. */
  sorter?: boolean | undefined;
  /** The header (title and count): `false` hides it, a node replaces it. @tr Başlık (ad ve sayı): `false` gizler, düğüm yerine geçer. */
  header?: unknown;
  /** The quota bar: `false` hides it. @tr Kota çubuğu: `false` gizler. */
  quota?: boolean | undefined;
  /** Bytes the bar counts against (default: the manager's `maxBytes`, else the storage quota). @tr Çubuğun karşılaştırdığı bayt (varsayılan: yöneticinin `maxBytes`'ı, yoksa depolama kotası). */
  limit?: number | undefined;
  /** The Make persistent button when storage is not persisted: `false` hides it. @tr Depolama kalıcı değilken "Kalıcı yap" düğmesi: `false` gizler. */
  persistButton?: boolean | undefined;
  /** A Remove all button under the list (default false). @tr Listenin altında "Tümünü kaldır" düğmesi (varsayılan false). */
  clearButton?: boolean | undefined;
  /** The empty state: a node replaces it, `false` shows nothing. @tr Boş durum: düğüm yerine geçer, `false` hiçbir şey göstermez. */
  empty?: unknown;
  /** Opens a saved item (the poster becomes a play button). @tr Kayıtlı bir öğeyi açar (kapak oynat düğmesi olur). */
  onOpen?: ((item: SavedMedia) => void) | undefined;
  /** Called after an item is removed. @tr Bir öğe kaldırıldıktan sonra çağrılır. */
  onRemove?: ((url: string) => void) | undefined;
  /** Props passed to every TransferRow (variant, actions, badge, meta, doneMotion…). @tr Her TransferRow'a verilen prop'lar (variant, actions, badge, meta, doneMotion…). */
  row?: Partial<TransferRowProps> | undefined;
  /** Motion on / off (`false` / "none"), passed to the rows. @tr Hareket açık / kapalı (`false` / "none"), satırlara verilir. */
  motion?: MaybeFn<unknown>;
  /** Texts. @tr Metinler. */
  labels?: DownloadQueueLabels | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const bytes = (n: number): string => String(applyPipe("bytes", n));
const kindOf = (type: string, url: string): string => {
  const m = /^(image|video|audio)\//.exec(type)?.[1];
  if (m) return m;
  const ext = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? "";
  return /^(mp4|webm|mov|m4v|mkv|ogv)$/.test(ext) ? "video" : /^(mp3|wav|ogg|oga|m4a|aac|flac|opus)$/.test(ext) ? "audio" : /^(jpe?g|png|gif|webp|avif|svg)$/.test(ext) ? "image" : "file";
};
const active = (s: string): boolean => s !== "done" && s !== "canceled";

/** `<DownloadQueue onOpen={(it) => play(it.url)} />` — the offline library: running downloads, saved media, quota. */
export function DownloadQueue(props: DownloadQueueProps): Element {
  const mgr = (): OfflineManager => props.manager ?? offline();
  const L = (): DownloadQueueLabels => props.labels ?? {};
  const sort: Signal<DownloadSort> = typeof props.sort === "function" ? props.sort : signal<DownloadSort>(props.sort ?? "newest");
  const inGroup = (g: string | undefined): boolean => { const want = val(props.group); return want == null || g === want; };

  const running = computed(() => mgr().tasks().filter((tk) => active(tk.state()) && inGroup(tk.group)));
  const saved = computed(() => {
    const list = mgr().items().filter((x) => inGroup(x.group));
    const s = sort();
    const by = s === "name" ? (a: SavedMedia, b: SavedMedia) => a.title.localeCompare(b.title)
      : s === "size" ? (a: SavedMedia, b: SavedMedia) => b.size - a.size
        : s === "oldest" ? (a: SavedMedia, b: SavedMedia) => a.saved - b.saved : (a: SavedMedia, b: SavedMedia) => b.saved - a.saved;
    return [...list].sort(by);
  });

  // ------------------------------------------------------------------ quota
  const q = signal<OfflineQuota | null>(null);
  const refresh = (): void => { void mgr().quota().then((x) => q.set(x), () => undefined); };
  effect(() => { mgr().items(); if (props.quota !== false) refresh(); });
  const limit = (): number => props.limit ?? (props.manager ? 0 : offlineManager.config().maxBytes);
  const quotaBar = (): unknown => {
    if (props.quota === false) return null;
    const x = q();
    if (!x) return null;
    const max = limit() || (isFinite(x.quota) ? x.quota : 0);
    const used = limit() ? x.mediaBytes : x.usage;
    const free = Math.max(0, max - used);
    const l = L();
    return h("div", { class: "m-dlq-quota" },
      h("div", { class: "m-dlq-quota-top" },
        h("span", { class: "m-dlq-quota-text" }, max ? l.quota?.(bytes(x.mediaBytes), bytes(free), bytes(used), bytes(max)) ?? t`${bytes(x.mediaBytes)} of media · ${bytes(free)} free` : bytes(x.mediaBytes)),
        x.persisted ? h(Badge, { class: "m-dlq-persisted", tone: "success", size: "xs" }, glyph(shieldCheck), l.persisted ?? t`Persisted`)
          : props.persistButton === false ? null
            : h(Button, { class: "m-dlq-persist", size: "sm", variant: "ghost", icon: shieldCheck, title: l.persistHint ?? t`Ask the browser not to clear these files when space runs low`,
              onClick: () => { void mgr().persist().then(refresh); } }, l.persist ?? t`Make persistent`)),
      max ? h(Progress, { class: "m-dlq-quota-bar", size: "sm", max: 1000, value: Math.round((used / max) * 1000), tone: used / max > 0.9 ? "danger" : used / max > 0.75 ? "warn" : "primary",
        ariaLabel: l.title ?? t`Storage used`, valueText: () => `${bytes(used)} / ${bytes(max)}` }) : null);
  };

  // ------------------------------------------------------------------ rows
  const rowProps = (): Partial<TransferRowProps> => ({ motion: props.motion, ...props.row });
  const taskRow = (it: () => DownloadTask): unknown => {
    const tk = it();
    const like: TransferLike = {
      name: () => tk.title, kind: () => kindOf("", tk.url), thumb: tk.poster, state: tk.state, progress: tk.progress,
      loaded: tk.loaded, total: tk.total, speed: tk.speed, eta: tk.eta, error: tk.error,
      pause: () => tk.pause(), resume: () => tk.resume(), cancel: () => tk.cancel(), retry: () => tk.retry(),
    };
    return h("li", { class: "m-dlq-item" }, h(TransferRow, { ...rowProps(), task: like, direction: "down" }));
  };
  const remove = async (url: string): Promise<void> => { await mgr().remove(url); props.onRemove?.(url); };
  const savedRow = (it: () => SavedMedia): unknown => {
    const x = it();
    const kind = kindOf(x.type, x.url);
    const like: TransferLike = { name: x.title, kind, thumb: x.poster, state: "done", progress: 1, loaded: x.size, total: x.size };
    const open = props.onOpen;
    const thumb = open ? () => h(Button, { class: "m-dlq-open", variant: "ghost", "aria-label": L().open?.(x.title) ?? t`Play ${x.title}`, onClick: () => open(x) },
      x.poster && kind !== "audio" ? h("img", { class: "m-transfer-img", src: x.poster, alt: "" }) : null, h("span", { class: "m-dlq-play", "aria-hidden": "true" }, glyph(playIcon))) : undefined;
    const meta: TransferRowProps["meta"] = props.row?.meta ?? ((): unknown => h("span", { class: "m-dlq-meta" }, [bytes(x.size), new Date(x.saved).toLocaleDateString()].join(" · ")));
    const rp: TransferRowProps = { ...rowProps(), task: like, direction: "down", onRemove: () => { void remove(x.url); }, meta };
    if (thumb) rp.thumb = thumb;
    return h("li", { class: "m-dlq-item" }, h(TransferRow, rp));
  };

  // ------------------------------------------------------------------ the parts
  const l = L();
  // sections and the sorter are drawn again only when they appear or go (not on every change of the lists)
  const hasRunning = computed(() => running().length > 0), hasSaved = computed(() => saved().length > 0), many = computed(() => saved().length > 1);
  const count = (): string => { const s = saved().length, r = running().length; return l.count?.(s, r) ?? (r ? t`${s} saved · ${r} downloading` : t`${s} saved`); };
  const header = (): unknown => ownPart(props.header, () => h("div", { class: "m-dlq-head" },
    h("div", { class: "m-dlq-title" }, h("span", { class: "m-dlq-name" }, l.title ?? t`Downloads`), h("span", { class: "m-dlq-count", "aria-live": "polite" }, count)),
    props.sorter === false ? null : () => (many() ? h(Segmented, {
      class: "m-dlq-sort", size: "sm" as const, value: sort, "aria-label": l.sort ?? t`Sort`,
      options: [{ value: "newest", label: l.newest ?? t`Newest` }, { value: "name", label: l.name ?? t`Name` }, { value: "size", label: l.size ?? t`Size` }],
    }) : null)));
  const emptyState = (): unknown => ownPart(props.empty, () => h(Empty, { size: "sm", icon: download, title: l.emptyTitle ?? t`Nothing saved for offline yet` }, l.empty ?? t`Saved videos and audio play here without a connection.`));
  const lists = h("div", { class: "m-dlq-lists" },
    () => (hasRunning() ? h("section", { class: "m-dlq-section", "aria-label": l.downloading ?? t`Downloading` },
      h("h3", { class: "m-dlq-sub" }, l.downloading ?? t`Downloading`),
      h("ul", { class: "m-dlq-list" }, h(For, { each: running, key: "id", children: taskRow }))) : null),
    () => (hasSaved() ? h("section", { class: "m-dlq-section", "aria-label": l.saved ?? t`On this device` },
      () => (hasRunning() ? h("h3", { class: "m-dlq-sub" }, l.saved ?? t`On this device`) : null),
      h("ul", { class: "m-dlq-list" }, h(For, { each: saved, key: "url", children: savedRow }))) : null),
    () => (!hasRunning() && !hasSaved() ? emptyState() : null));

  return h("div", {
    ...rest(props, ["manager", "group", "sort", "sorter", "header", "quota", "limit", "persistButton", "clearButton", "empty", "onOpen", "onRemove", "row", "motion", "labels", "class"]),
    class: () => cx("m-dlq", val(props.class)), role: "region", "aria-label": l.title ?? t`Downloads`,
  },
  props.header === false ? null : header(),
  quotaBar,
  lists,
  () => (props.clearButton && hasSaved() ? h("div", { class: "m-dlq-foot" },
    h(Button, { class: "m-dlq-clear", size: "sm", variant: "ghost", onClick: () => { void mgr().clear(); } }, l.clear ?? t`Remove all`)) : null));
}
