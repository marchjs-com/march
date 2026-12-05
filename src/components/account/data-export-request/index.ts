// DataExportRequest (march/account): the "download my data" screen of a privacy page (KVKK / GDPR right of access and
// portability). People pick what to include (categories with their sizes, all by default) and the format (JSON, CSV,
// an HTML archive to open in a browser), then Request. The request moves through requested → preparing (a progress
// bar, or "usually takes N hours") → ready (Download, available until a date, with a countdown) and ends expired or
// failed, where it can be requested again. Earlier requests are listed under it, a legal note closes it.
// UI only: requesting, downloading and cancelling are the app's hooks; their promises show busy / error here. The
// status comes from the app (`request`, live) or from what onRequest resolves; the clock is injectable (`now`).
import "./data-export-request.css";
import { signal, computed, effect, untrack, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Button } from "../../actions/button/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { download as downloadGlyph } from "../../../icons/glyphs/download.ts";
import { refresh as refreshGlyph } from "../../../icons/glyphs/refresh.ts";
import { packageBox as archiveGlyph } from "../../../icons/glyphs/packageBox.ts";
import type { IconProp } from "../../../icons/types.ts";
import { task, nowMs, msOf, dayText, swapIn, type Clock, type When, type PrivacyMotion } from "../privacy-kit.ts";
import tr from "./tr.ts";

// Countdown (with its CountRoll and ProgressRing) is a lazy part: only a ready archive shows it, so the entry does not
// carry it; it is drawn under the owner of the place it stands in, so it is disposed with it.
const lazyCountdown = (p: Record<string, unknown>): HTMLElement => {
  const box = h("span", { class: "m-dx-countdown" }) as HTMLElement;
  const owner = getOwner();
  void import("../../time/countdown/index.ts").then((m) => { box.append(runWithOwner(owner, () => h(m.Countdown, p as never)) as Node); });
  return box;
};

messages("tr", tr);

/** Where a request is: received, being prepared, ready to download, past its download date, or failed. */
export type ExportStatus = "requested" | "preparing" | "ready" | "expired" | "failed";

/** One kind of data people can include. */
export interface ExportCategory {
  /** Stable key (sent to onRequest). */
  id: string;
  /** Name ("Messages"). */
  label: string;
  /** About how big it is, in bytes (shown, and summed). */
  size?: number | undefined;
  /** A short line under the name ("Chats and group messages since 2019"). */
  hint?: unknown;
  /** Always included (a disabled, checked box). */
  required?: boolean | undefined;
}

/** A format choice: a name and a line saying what it is good for. */
export interface ExportFormatOption { value: string; label: string; hint?: string | undefined }

/** A request (the current one or an earlier one). */
export interface ExportRequest {
  /** Stable key of the request. */
  id?: string | number | undefined;
  status: ExportStatus;
  /** The category ids it includes. */
  categories?: readonly string[] | undefined;
  /** Its format ("json", "csv", "html"). */
  format?: string | undefined;
  /** When it was asked for. */
  requestedAt?: When | undefined;
  /** Ready: until when the download works (past it, the request counts as expired). */
  expiresAt?: When | undefined;
  /** Preparing: 0–1 (none: an indeterminate bar with the usual time). */
  progress?: number | null | undefined;
  /** Ready: the archive's size in bytes. */
  size?: number | undefined;
  /** Failed: what went wrong (shown). */
  error?: string | undefined;
}

/** What onRequest receives. */
export interface ExportChoice { categories: string[]; format: string }

/** Own texts (functions where a number or a date goes in). */
export interface DataExportLabels {
  /** The region's name (default "Download your data"). */
  title?: string | undefined;
  /** Heading of the category list (default "What to include"). */
  include?: string | undefined;
  /** The box that picks every category (default "Everything"). */
  all?: string | undefined;
  /** The total of the picked sizes (default "About 1.2 GB"). */
  total?: ((size: string) => string) | undefined;
  /** Heading of the format choice (default "Format"). */
  format?: string | undefined;
  /** The request button (default "Request my data"). */
  request?: string | undefined;
  /** The button after an expired or failed request (default "Request again"). */
  again?: string | undefined;
  /** Requested: the title (default "Request received"). */
  requested?: string | undefined;
  /** Requested / preparing without progress: how long it takes (default "This usually takes about 24 hours. We will e-mail you when it is ready."). */
  usually?: ((hours: number) => string) | undefined;
  /** Preparing: the title (default "Preparing your archive"). */
  preparing?: string | undefined;
  /** Ready: the title (default "Your archive is ready"). */
  ready?: string | undefined;
  /** Ready: until when (default "Available until 4 Jan"). */
  until?: ((date: string) => string) | undefined;
  /** The download button (default "Download"). */
  download?: string | undefined;
  /** The cancel button of a request being prepared (default "Cancel request"). */
  cancel?: string | undefined;
  /** Expired: the title (default "The download link expired on 4 Jan"). */
  expired?: ((date: string) => string) | undefined;
  /** Failed: the title (default "We could not prepare your archive"). */
  failed?: string | undefined;
  /** The "asked on" line (default "Requested on 3 Dec"). */
  askedOn?: ((date: string) => string) | undefined;
  /** Heading of the earlier requests (default "Earlier requests"). */
  history?: string | undefined;
  /** Status names in the list and the badges. */
  status?: Partial<Record<ExportStatus, string>> | undefined;
  /** Text of the nothing-picked warning (default "Pick at least one kind of data."). */
  empty?: string | undefined;
}

export interface DataExportRequestProps {
  /** The kinds of data people can include, with their sizes (`{ id, label, size, hint, required }`). @tr Dahil edilebilecek veri türleri, boyutlarıyla (`{ id, label, size, hint, required }`). */
  categories: MaybeFn<readonly ExportCategory[]>;
  /** The categories picked at first (default all). @tr Başta seçili kategoriler (varsayılan hepsi). */
  selected?: readonly string[] | undefined;
  /** The formats offered: ids or `{ value, label, hint }` (default JSON, CSV and HTML archive). @tr Sunulan biçimler: kimlikler ya da `{ value, label, hint }` (varsayılan JSON, CSV ve HTML arşivi). */
  formats?: readonly (string | ExportFormatOption)[] | undefined;
  /** The format picked at first (default the first one). @tr Başta seçili biçim (varsayılan ilki). */
  format?: string | undefined;
  /** The current request, from the app (live): its status drives the screen. Without it, what onRequest resolves is shown. @tr Uygulamadan gelen güncel istek (canlı): ekranı durumu belirler. Verilmezse onRequest'in döndürdüğü gösterilir. */
  request?: MaybeFn<ExportRequest | null | undefined>;
  /** Earlier requests, newest first (a list under the form). @tr Önceki istekler, en yenisi önce (formun altında liste). */
  history?: MaybeFn<readonly ExportRequest[] | undefined>;
  /** Asks for the archive: `({ categories, format }) => Promise<ExportRequest | void>`; busy while it runs, its error is shown. @tr Arşivi ister: `({ categories, format }) => Promise<ExportRequest | void>`; çalışırken meşgul, hatası gösterilir. */
  onRequest?: ((choice: ExportChoice) => unknown) | undefined;
  /** Downloads a ready archive (the app starts the download); busy while its promise runs. @tr Hazır arşivi indirir (indirmeyi uygulama başlatır); sözü sürerken meşgul. */
  onDownload?: ((request: ExportRequest) => unknown) | undefined;
  /** Cancels a request being prepared (a Cancel button appears). @tr Hazırlanan isteği iptal eder (İptal düğmesi çıkar). */
  onCancel?: ((request: ExportRequest) => unknown) | undefined;
  /** How many hours preparing usually takes, said while there is no progress (default 24). @tr Hazırlığın genelde kaç saat sürdüğü; ilerleme yokken söylenir (varsayılan 24). */
  etaHours?: number | undefined;
  /** A short legal note at the end (a text or a node: the right of access, how long archives are kept). @tr Sonda kısa bir yasal not (metin ya da düğüm: erişim hakkı, arşivlerin ne kadar tutulduğu). */
  legal?: unknown;
  /** The clock (`() => Date | ms`, default the real time): expiry and the countdown read it; tests pass a fixed date. @tr Saat (`() => Date | ms`, varsayılan gerçek zaman): süre bitişi ve geri sayım bunu okur; testler sabit tarih verir. */
  now?: Clock | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: DataExportLabels | undefined;
  /** Own icons: `download`, `again` (request again), `archive` (the ready panel); `false` hides one. @tr Kendi ikonların: `download`, `again` (yeniden iste), `archive` (hazır paneli); `false` gizler. */
  icons?: { download?: IconProp; again?: IconProp; archive?: IconProp } | undefined;
  /** How a new status comes in: "rise" (default), "fade", "none" / false or `(el, status) => playback`. @tr Yeni durumun gelişi: "rise" (varsayılan), "fade", "none" / false ya da `(el, status) => playback`. */
  motion?: MaybeFn<PrivacyMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const FORMATS: Record<string, () => ExportFormatOption> = {
  json: () => ({ value: "json", label: "JSON", hint: t`Machine-readable, to move your data to another service` }),
  csv: () => ({ value: "csv", label: "CSV", hint: t`Tables that open in a spreadsheet` }),
  html: () => ({ value: "html", label: t`HTML archive`, hint: t`Pages to browse offline` }),
};
const formatOf = (f: string | ExportFormatOption): ExportFormatOption => (typeof f === "string" ? FORMATS[f]?.() ?? { value: f, label: f.toUpperCase() } : f);
const TONE: Record<ExportStatus, string> = { requested: "info", preparing: "info", ready: "success", expired: "neutral", failed: "danger" };

/**
 * "Download my data": pick the categories and the format, request, then follow the request until its download.
 * `<DataExportRequest categories={cats} onRequest={(c) => api.exportData(c)} request={$req} onDownload={(r) => api.download(r.id)} />`
 */
export function DataExportRequest(props: DataExportRequestProps): Element {
  const L = (): DataExportLabels => props.labels ?? {};
  const cats = (): readonly ExportCategory[] => val(props.categories) ?? [];
  const now = (): number => nowMs(props.now);
  const formats = computed(() => (props.formats ?? ["json", "csv", "html"]).map(formatOf));
  const picked = signal<string[]>(untrack(() => [...(props.selected ?? cats().map((c) => c.id))]));
  const format = signal<string>(untrack(() => props.format ?? formats()[0]?.value ?? "json"));
  const own = signal<ExportRequest | null>(null);
  const expiredTick = signal(0);
  const asking = task(), getting = task(), stopping = task();
  const fmtId = uid("m-dx-fmt");

  // the current request: the app's (live) or the one onRequest gave; a ready one past its date counts as expired
  const current = computed(() => val(props.request) ?? own());
  const status = computed<ExportStatus | null>(() => {
    expiredTick();
    const r = current();
    if (!r) return null;
    return r.status === "ready" && msOf(r.expiresAt) <= now() ? "expired" : r.status;
  });
  const active = (): boolean => { const s = status(); return s === "requested" || s === "preparing" || s === "ready"; };
  const isPicked = (c: ExportCategory): boolean => !!c.required || picked().includes(c.id);
  const chosen = (): string[] => cats().filter(isPicked).map((c) => c.id);
  const totalSize = (): number => cats().filter(isPicked).reduce((n, c) => n + (c.size ?? 0), 0);
  const statusName = (s: ExportStatus): string => L().status?.[s] ?? ({ requested: t`Requested`, preparing: t`Preparing`, ready: t`Ready`, expired: t`Expired`, failed: t`Failed` })[s];
  const day = (w: When | undefined): string => dayText(msOf(w), now());

  const ask = async (choice: ExportChoice): Promise<void> => {
    const r = await asking.run(() => props.onRequest?.(choice));
    if (r.ok) own.set(r.value && typeof r.value === "object" ? (r.value as ExportRequest) : { status: "requested", requestedAt: now(), ...choice });
  };
  const request = (): void => { if (chosen().length) void ask({ categories: chosen(), format: format() }); };

  // the form: categories (all by default, "Everything" is mixed while only some are picked), the format, Request
  const allBox = h(Checkbox, {
    class: "m-dx-all", label: () => L().all ?? t`Everything`,
    value: live(() => cats().every(isPicked)), indeterminate: live(() => !cats().every(isPicked) && cats().some((c) => !c.required && isPicked(c))),
    onChange: (on: boolean) => picked.set(on ? cats().map((c) => c.id) : []),
  });
  const catRow = (c: ExportCategory): unknown => h("li", { class: "m-dx-cat" },
    h(Checkbox, {
      label: c.label, hint: c.hint, disabled: !!c.required, value: live(() => isPicked(c)),
      onChange: (on: boolean) => picked.set(on ? [...picked.peek(), c.id] : picked.peek().filter((k) => k !== c.id)),
    }),
    c.size != null ? h("span", { class: "m-dx-size" }, applyPipe("bytes", c.size)) : null);
  const form = (): unknown => h("div", { class: "m-dx-form" },
    h("fieldset", { class: "m-dx-group" },
      h("legend", { class: "m-dx-legend" }, () => L().include ?? t`What to include`),
      allBox,
      h("ul", { class: "m-dx-cats", role: "list" }, () => cats().map(catRow)),
      h("p", { class: "m-dx-total" }, () => {
        const size = totalSize();
        return !chosen().length ? (L().empty ?? t`Pick at least one kind of data.`) : size ? (L().total?.(applyPipe("bytes", size)) ?? t`About ${applyPipe("bytes", size)}`) : "";
      })),
    h("div", { class: "m-dx-group" },
      h("span", { class: "m-dx-legend", id: fmtId }, () => L().format ?? t`Format`),
      h(ChoicePicker, { labelledby: fmtId, options: () => formats().map((f) => ({ value: f.value, label: f.label })), value: live(() => format()), onChange: (v: unknown) => format.set(String(v)) }),
      h("p", { class: "m-dx-hint" }, () => formats().find((f) => f.value === format())?.hint ?? "")),
    () => asking.error() && h(Alert, { tone: "danger", class: "m-dx-error" }, asking.error()),
    h("div", { class: "m-dx-actions" },
      h(Button, {
        variant: "primary", loading: () => asking.busy(), disabled: () => !chosen().length || !props.onRequest, onClick: request,
        icon: () => (status() === "expired" || status() === "failed" ? ownIcon(props.icons?.again, refreshGlyph, null) : null),
      }, () => (status() === "expired" || status() === "failed" ? L().again ?? t`Request again` : L().request ?? t`Request my data`))));

  // the status panel of a request: one look per status
  const asked = (r: ExportRequest): unknown => (r.requestedAt != null ? h("p", { class: "m-dx-asked" }, L().askedOn?.(day(r.requestedAt)) ?? t`Requested on ${day(r.requestedAt)}`) : null);
  const usually = (): string => { const n = props.etaHours ?? 24; return L().usually?.(n) ?? t`This usually takes about ${n} hours. We will e-mail you when it is ready.`; };
  const panel = (s: ExportStatus, r: ExportRequest): unknown => {
    if (s === "requested" || s === "preparing") {
      const p = r.progress;
      return h("div", { class: "m-dx-status", "data-status": s },
        h("div", { class: "m-dx-status-head" }, h("strong", null, s === "preparing" ? L().preparing ?? t`Preparing your archive` : L().requested ?? t`Request received`), h(Badge, { tone: TONE[s] }, statusName(s))),
        h(Progress, { value: p == null ? null : Math.round(p * 100), showValue: p != null, ariaLabel: L().preparing ?? t`Preparing your archive`, size: "sm" }),
        p == null ? h("p", { class: "m-dx-hint" }, usually()) : null,
        asked(r),
        props.onCancel ? h("div", { class: "m-dx-actions" },
          h(Button, { variant: "ghost", size: "sm", loading: () => stopping.busy(), onClick: () => void stopping.run(() => props.onCancel?.(r)).then((x) => { if (x.ok && !props.request) own.set(null); }) }, () => L().cancel ?? t`Cancel request`)) : null,
        () => stopping.error() && h(Alert, { tone: "danger" }, stopping.error()));
    }
    if (s === "ready") {
      const until = msOf(r.expiresAt);
      return h("div", { class: "m-dx-status m-dx-ready", "data-status": s },
        h("div", { class: "m-dx-status-head" },
          ownIcon(props.icons?.archive, archiveGlyph, "m-dx-archive"),
          h("div", { class: "m-dx-ready-text" },
            h("strong", null, L().ready ?? t`Your archive is ready`),
            h("span", { class: "m-dx-meta" }, [r.size != null ? applyPipe("bytes", r.size) : null, r.format ? formatOf(r.format).label : null].filter(Boolean).join(" · "))),
          h(Badge, { tone: TONE[s] }, statusName(s))),
        Number.isFinite(until) ? h("div", { class: "m-dx-until" },
          h("span", null, L().until?.(day(r.expiresAt)) ?? t`Available until ${day(r.expiresAt)}`),
          lazyCountdown({ to: until, variant: "plain", size: "sm", units: ["days", "hours", "minutes"], now, end: false, onEnd: () => expiredTick.set(expiredTick.peek() + 1), motion: () => (val(props.motion) === false || val(props.motion) === "none" ? false : undefined) })) : null,
        h("div", { class: "m-dx-actions" },
          h(Button, { variant: "primary", loading: () => getting.busy(), disabled: !props.onDownload, icon: ownIcon(props.icons?.download, downloadGlyph, null), onClick: () => void getting.run(() => props.onDownload?.(r)) }, () => L().download ?? t`Download`)),
        () => getting.error() && h(Alert, { tone: "danger" }, getting.error()),
        asked(r));
    }
    // expired / failed: a note above the form, which requests again
    return h(Alert, { tone: s === "failed" ? "danger" : "neutral", class: "m-dx-status", title: s === "failed" ? L().failed ?? t`We could not prepare your archive` : L().expired?.(day(r.expiresAt)) ?? t`The download link expired on ${day(r.expiresAt)}` },
      s === "failed" && r.error ? r.error : null);
  };

  // the earlier requests: date, format, status, and Download while one is still ready
  const historyRow = (r: ExportRequest): unknown => {
    const s: ExportStatus = r.status === "ready" && msOf(r.expiresAt) <= now() ? "expired" : r.status;
    return h("li", { class: "m-dx-past" },
      h("span", { class: "m-dx-past-date" }, day(r.requestedAt)),
      h("span", { class: "m-dx-meta" }, [r.format ? formatOf(r.format).label : null, r.categories ? `${r.categories.length}/${cats().length}` : null].filter(Boolean).join(" · ")),
      h(Badge, { tone: TONE[s], size: "xs" }, statusName(s)),
      s === "ready" && props.onDownload ? h(Button, { size: "sm", variant: "ghost", icon: ownIcon(props.icons?.download, downloadGlyph, null), onClick: () => void getting.run(() => props.onDownload?.(r)) }, () => L().download ?? t`Download`) : null);
  };

  let body!: HTMLElement;
  const root = h("section", { class: () => cx("m-dx", status() && `is-${status()}`, val(props.class)), "aria-label": () => L().title ?? t`Download your data` },
    body = h("div", { class: "m-dx-body" }, () => {
      const s = status(), r = current();
      return untrack(() => [s && r ? panel(s, r) : null, active() ? null : form()]);
    }) as HTMLElement,
    () => { const list = val(props.history) ?? []; return list.length ? h("div", { class: "m-dx-history" }, h("h3", { class: "m-dx-legend" }, () => L().history ?? t`Earlier requests`), h("ul", { class: "m-dx-past-list", role: "list" }, list.map(historyRow))) : null; },
    props.legal != null ? h("div", { class: "m-dx-legal" }, props.legal) : null,
    h(LiveStatus, { visible: false, text: () => { const s = status(); return s ? statusName(s) : ""; } })) as HTMLElement;

  // a new status comes in on the motion engine (not the first one: the screen opens as it is)
  let first = true;
  effect(() => { const s = status(); untrack(() => { if (first) { first = false; return; } swapIn(body.firstElementChild, props.motion, s ?? "form"); }); });
  return root;
}
