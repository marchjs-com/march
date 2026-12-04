// CodecSupport (march/library): what this device can do with each codec, as a matrix. Rows are codecs (H.264 profiles,
// HEVC, VP8, VP9, AV1, Opus, AAC, MP3, FLAC), columns play / decode / encode / record; each cell is a StatusDot with a
// ⚡ Badge when hardware does it. A ribbon names the best codec for this device (pickCodec), a picker filters video /
// audio, a button copies the report as text. While the probe runs the dots blink; as it resolves they pop in on the
// motion engine (play, staggered; still with `motion={false}` or reduced motion).
import "./codec-support.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, type ClassProp } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { codecSupport, pickCodec, codecReportText, type CodecReport, type CodecStatus, type CodecCheck, type CodecEnv, type PickedCodec, type CodecUse } from "../../../media-tools/codecs.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { refresh as refreshIcon } from "../../../icons/glyphs/refresh.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A column of the matrix. */
export type CodecColumn = "play" | "decode" | "encode" | "record";
/** Which codecs are listed. */
export type CodecFilter = "all" | "video" | "audio";

export interface CodecSupportProps {
  /** A ready report (or its promise) instead of probing this device. @tr Bu cihazı yoklamak yerine hazır bir rapor (ya da onun promise'i). */
  report?: CodecReport | Promise<CodecReport> | undefined;
  /** The browser APIs to probe (fakes in tests); default the browser's own. @tr Yoklanacak tarayıcı API'leri (testlerde sahteleri); varsayılan tarayıcının kendileri. */
  env?: CodecEnv | undefined;
  /** Codecs listed first: "all" (default), "video" or "audio". @tr İlk listelenen kodekler: "all" (varsayılan), "video" ya da "audio". */
  filter?: CodecFilter | undefined;
  /** The video / audio picker above the matrix (default true). @tr Matrisin üstündeki video / ses seçici (varsayılan true). */
  picker?: boolean | undefined;
  /** Columns shown, in order (default play, decode, encode, record). @tr Gösterilen sütunlar, sırayla (varsayılan play, decode, encode, record). */
  columns?: readonly CodecColumn[] | undefined;
  /** Only these codec ids ("h264-high", "vp9", "opus"…). @tr Yalnız bu kodek kimlikleri ("h264-high", "vp9", "opus"…). */
  codecs?: readonly string[] | undefined;
  /** The "best for this device" ribbon: the job it picks for ("encode" default, "record", "play") or false. @tr "Bu cihaz için en iyisi" şeridi: seçtiği iş ("encode" varsayılan, "record", "play") ya da false. */
  best?: Exclude<CodecUse, "decode"> | false | undefined;
  /** Codecs the ribbon tries first ("h264" for compatibility). @tr Şeridin önce denediği kodekler (uyumluluk için "h264"). */
  prefer?: readonly string[] | undefined;
  /** The copy-report button (default true). @tr Raporu kopyala düğmesi (varsayılan true). */
  copy?: boolean | undefined;
  /** The probe-again button (default true). @tr Yeniden yokla düğmesi (varsayılan true). */
  refresh?: boolean | undefined;
  /** The codec string under each name (default true). @tr Her adın altındaki kodek dizesi (varsayılan true). */
  codecStrings?: boolean | undefined;
  /** The ⚡ hardware mark: true (default), false, or your own node. @tr ⚡ donanım işareti: true (varsayılan), false ya da kendi düğümünüz. */
  hardwareMark?: unknown;
  /** Cells pop in when the probe resolves: false or "none" keeps them still; a function `(el, i) => void` plays your own. @tr Yoklama bitince hücreler belirir: false ya da "none" durgun tutar; `(el, i) => void` işlevi kendi hareketinizi oynatır. */
  motion?: boolean | "none" | ((el: Element, index: number) => void) | undefined;
  /** Called with each new report. @tr Her yeni raporla çağrılır. */
  onReport?: ((report: CodecReport) => void) | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinleriniz; her biri yerleşik olana döner. */
  labels?: {
    title?: string; codec?: string; play?: string; decode?: string; encode?: string; record?: string;
    all?: string; video?: string; audio?: string; yes?: string; no?: string; maybe?: string; checking?: string;
    hardware?: string; best?: string; bestVideo?: string; bestAudio?: string; none?: string; copy?: string; copied?: string; refresh?: string; filter?: string;
  } | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

const COLUMNS: readonly CodecColumn[] = ["play", "decode", "encode", "record"];

/** `<CodecSupport />` probes this device; `<CodecSupport filter="video" best="record" prefer={["h264"]} />`. */
export function CodecSupport(props: CodecSupportProps): Element {
  const L = (k: keyof NonNullable<CodecSupportProps["labels"]>, d: string): string => props.labels?.[k] ?? d;
  const report = signal<CodecReport | null>(null);
  const failed = signal(false);
  const filter = signal<CodecFilter>(untrack(() => props.filter) ?? "all");
  effect(() => { const f = props.filter; if (f) untrack(() => filter.set(f)); });
  const best = signal<{ video: PickedCodec | null; audio: PickedCodec | null } | null>(null);
  let animated = 0;

  const load = (fresh: boolean): void => {
    failed.set(false);
    const src = !fresh && props.report ? props.report : codecSupport({ refresh: fresh, env: props.env, only: props.codecs });
    Promise.resolve(src).then((r) => {
      report.set(r);
      props.onReport?.(r);
    }, () => failed.set(true));
  };
  load(false);
  // the ribbon: picked again when the report, the job or the preference changes (the last answer wins)
  let asked = 0;
  effect(() => {
    const r = report(), use = props.best ?? "encode", prefer = props.prefer, env = props.env;
    if (!r || use === false) return;
    const me = ++asked;
    const pick = (kind: "video" | "audio"): Promise<PickedCodec | null> => pickCodec({ kind, use, prefer, env }).catch(() => null);
    void Promise.all([pick("video"), pick("audio")]).then(([video, audio]) => { if (me === asked) best.set({ video, audio }); });
  });

  const label = (c: CodecColumn): string => L(c, c === "play" ? t`Play` : c === "decode" ? t`Decode` : c === "encode" ? t`Encode` : t`Record`);
  const cols = (): readonly CodecColumn[] => props.columns ?? COLUMNS;
  const rows = computed(() => {
    const r = report();
    const f = filter();
    const ids = props.codecs;
    // before the probe answers: the codec list with blinking dots
    const list: CodecStatus[] = r ? r.all : [];
    return list.filter((c) => (f === "all" || c.kind === f) && (!ids || ids.includes(c.id)));
  });

  const hwMark = (): unknown => {
    const m = props.hardwareMark;
    if (m === false) return null;
    return h("span", { class: "m-codecs-hw" }, m === undefined || m === true ? h(Badge, { tone: "warn", size: "xs", ariaLabel: L("hardware", t`hardware`) }, "⚡") : m);
  };
  const cellText = (c: CodecCheck): string => (c.ok ? (c.maybe ? L("maybe", t`Maybe`) : L("yes", t`Yes`)) : L("no", t`No`)) + (c.ok && c.hardware ? `, ${L("hardware", t`hardware`)}` : "");

  let index = 0;
  const quiet = (): boolean => (typeof props.motion === "function" ? still() : still(props.motion));
  const pop = (el: Element): void => {
    const m = props.motion;
    const i = index++;
    if (typeof m === "function") { m(el, i); return; }
    if (quiet()) return;
    play(el, [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1)" }], { duration: 340, easing: "back", delay: Math.min(i * 22, 700) });
  };

  const cell = (st: CodecStatus, col: CodecColumn, fresh: boolean): Element => {
    const c = st[col];
    const tone = c.ok ? (c.maybe ? "warn" : "success") : "neutral";
    const mark = h("span", { class: "m-codecs-mark" }, h(StatusDot, { tone, size: "sm", label: cellText(c) }), c.ok && c.hardware ? hwMark() : null);
    if (fresh) pop(mark);
    return h("td", { class: cx("m-codecs-cell", c.ok ? "is-yes" : "is-no", c.ok && c.hardware && "is-hw"), "data-col": col }, mark);
  };

  const isBest = (st: CodecStatus): boolean => { const b = best(); return !!b && (b.video?.id === st.id || b.audio?.id === st.id); };
  const body = (): unknown => {
    const r = report();
    if (!r) {
      // skeleton rows while probing
      return [0, 1, 2, 3].map(() => h("tr", { class: "m-codecs-row is-pending" },
        h("th", { scope: "row" }, h("span", { class: "m-codecs-ghost" })),
        cols().map(() => h("td", { class: "m-codecs-cell" }, h(StatusDot, { tone: "neutral", size: "sm", pulse: quiet() ? false : "blink", label: L("checking", t`Checking`) })))));
    }
    const fresh = r.at !== animated;
    animated = r.at;
    index = 0;
    const list = rows();
    if (!list.length) return h("tr", {}, h("td", { colspan: String(cols().length + 1), class: "m-codecs-empty" }, L("none", t`No codecs`)));
    return list.map((st) => h("tr", { class: () => cx("m-codecs-row", isBest(st) && "is-best"), "data-codec": st.id },
      h("th", { scope: "row", class: "m-codecs-name" },
        h("span", { class: "m-codecs-label" }, st.label, () => (isBest(st) ? h(Badge, { tone: "success", size: "xs", class: "m-codecs-best-tag" }, L("best", t`Best`)) : null)),
        props.codecStrings === false ? null : h("code", { class: "m-codecs-string" }, st.codec)),
      cols().map((col) => cell(st, col, fresh))));
  };

  const ribbon = (): unknown => {
    if (props.best === false) return null;
    const b = best();
    if (!b) return null;
    const f = filter();
    const item = (kind: "video" | "audio", p: PickedCodec | null): unknown => (f !== "all" && f !== kind ? null
      : h("span", { class: "m-codecs-pick", "data-kind": kind },
        h("span", { class: "m-codecs-pick-k" }, kind === "video" ? L("bestVideo", t`Best video`) : L("bestAudio", t`Best audio`)),
        h("strong", { class: "m-codecs-pick-v" }, p ? p.label : L("none", t`None`)),
        p?.hardware ? hwMark() : null));
    return h("div", { class: "m-codecs-ribbon", role: "status" }, item("video", b.video), item("audio", b.audio));
  };

  const copyText = (): string => {
    const r = report();
    return r ? codecReportText(r, { play: label("play"), decode: label("decode"), encode: label("encode"), record: label("record"), yes: L("yes", t`Yes`), no: L("no", t`No`), hardware: L("hardware", t`hardware`) }) : "";
  };

  const head = h("div", { class: "m-codecs-head" },
    props.picker === false ? null : h(ChoicePicker, {
      class: "m-codecs-filter", "aria-label": L("filter", t`Show`), value: filter,
      options: () => [{ value: "all", label: L("all", t`All`) }, { value: "video", label: L("video", t`Video`) }, { value: "audio", label: L("audio", t`Audio`) }],
    }),
    h("span", { class: "m-codecs-tools" },
      props.refresh === false ? null : h(IconButton, { class: "m-codecs-refresh", icon: refreshIcon, label: () => L("refresh", t`Check again`), onClick: () => { report.set(null); best.set(null); load(true); } }),
      props.copy === false ? null : h(CopyButton, { class: "m-codecs-copy", text: copyText, label: () => L("copy", t`Copy report`), copiedLabel: () => L("copied", t`Copied`) })));

  return h("div", { class: () => cx("m-codecs", val(props.class)), role: "group", "aria-label": () => L("title", t`Codec support`), "aria-busy": () => (report() ? null : "true") },
    head, ribbon,
    () => (failed() ? h("p", { class: "m-codecs-empty", role: "alert" }, L("none", t`No codecs`)) : null),
    h("div", { class: "m-codecs-scroll" },
      h("table", { class: "m-codecs-table" },
        h("caption", { class: "m-sr-only" }, () => L("title", t`Codec support`)),
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, () => L("codec", t`Codec`)), () => cols().map((c) => h("th", { scope: "col", "data-col": c }, label(c))))),
        h("tbody", {}, body)))) as Element;
}
