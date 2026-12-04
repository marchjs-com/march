// SizeTarget (march/library): make a file fit a size. Drop or choose a file, pick a target (messaging, e-mail, chat image,
// web image, or type your own), and a big gauge shows the file against the target: the arc fills to the file's size, a
// tick marks the target, green under it, red over it. Compress runs compressTo (march/media-tools/compress) with a live
// ProgressRing and Cancel; the gauge then glides down to the new size, images get a before / after slider, and a result
// card shows the saving, the details, Download and (with a `library`) Save to library.
import "./size-target.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { cx, val, clamp, type ClassProp } from "../../../core/util.ts";
import { errorText } from "../../../ui/format.ts";
import { track } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { TARGETS, compressTo, kindOf, type SizeTargetPreset, type CompressOptions, type CompressResult } from "../../../media-tools/compress.ts";
import { FileUpload } from "../../forms/file-upload/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { BeforeAfter } from "../../landing/before-after/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Card } from "../../data/card/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import tr from "./tr.ts";

messages("tr", tr);

const bytesText = (n: number): string => String(applyPipe("bytes", Math.max(0, Math.round(n))));

/** Where a result can be saved: anything with `add(blob, meta)` (a MediaLibrary from march/media-lib). */
export interface SizeTargetLibrary { add(blob: Blob, meta?: Record<string, unknown>): Promise<unknown> | unknown }

export interface SizeTargetProps {
  /** A file to start with (also when it changes). @tr Başlangıç dosyası (değişince de alınır). */
  file?: Blob | File | null | undefined;
  /** Size presets (default TARGETS: messaging 16 MB, e-mail 25 MB, chat image 1 MB, web image 200 KB, custom); presets for other kinds of file are hidden. @tr Boyut hazır ayarları (varsayılan TARGETS: mesajlaşma 16 MB, e-posta 25 MB, sohbet görseli 1 MB, web görseli 200 KB, özel); başka türde dosyalar için olanlar gizlenir. */
  targets?: readonly SizeTargetPreset[] | undefined;
  /** The preset chosen first (id, default the first that suits the file). @tr İlk seçili hazır ayar (kimlik, varsayılan dosyaya uyan ilki). */
  target?: string | undefined;
  /** The custom size in bytes (default 5 MB). @tr Özel boyut, bayt (varsayılan 5 MB). */
  customBytes?: number | undefined;
  /** File types accepted (default "image/*,video/*,audio/*"). @tr Kabul edilen dosya türleri (varsayılan "image/*,video/*,audio/*"). */
  accept?: string | undefined;
  /** "quality" (default) or "speed". @tr "quality" (varsayılan) ya da "speed". */
  prefer?: "quality" | "speed" | undefined;
  /** Largest width of the result (never upscaled). @tr Sonucun en büyük genişliği (asla büyütülmez). */
  maxWidth?: number | undefined;
  /** Largest height of the result (never upscaled). @tr Sonucun en büyük yüksekliği (asla büyütülmez). */
  maxHeight?: number | undefined;
  /** Shows a "Save to library" button that calls `library.add(blob, { name, source })`. @tr `library.add(blob, { name, source })` çağıran "Kitaplığa kaydet" düğmesini gösterir. */
  library?: SizeTargetLibrary | undefined;
  /** The before / after slider for images (default true). @tr Görseller için önce / sonra kaydırıcısı (varsayılan true). */
  compare?: boolean | undefined;
  /** The Download button (default true). @tr İndir düğmesi (varsayılan true). */
  download?: boolean | undefined;
  /** The compressor (default compressTo); replace it to run on a server or in tests. @tr Sıkıştırıcı (varsayılan compressTo); sunucuda ya da testlerde çalıştırmak için değiştirin. */
  compress?: ((blob: Blob, opts: CompressOptions) => Promise<CompressResult>) | undefined;
  /** Extra options passed to the compressor (codecs, image codec, transcoder…). @tr Sıkıştırıcıya geçen ek seçenekler (kodekler, görsel kodeği, dönüştürücü…). */
  options?: Partial<CompressOptions> | undefined;
  /** The gauge glides to new sizes: false or "none" jumps. @tr Gösterge yeni boyutlara kayar: false ya da "none" atlar. */
  motion?: boolean | "none" | undefined;
  /** Called with each finished result. @tr Her biten sonuçla çağrılır. */
  onDone?: ((result: CompressResult) => void) | undefined;
  /** Called when compressing fails. @tr Sıkıştırma başarısız olunca çağrılır. */
  onError?: ((error: unknown) => void) | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinleriniz; her biri yerleşik olana döner. */
  labels?: {
    title?: string; drop?: string; target?: string; custom?: string; customUnit?: string; compress?: string; again?: string; cancel?: string;
    working?: string; gauge?: string; of?: string; fits?: string; over?: string; before?: string; after?: string; result?: string;
    download?: string; save?: string; saved?: string; smaller?: (pct: number) => string; empty?: string; quality?: string; bitrate?: string; passes?: string;
  } | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

type Phase = "idle" | "working" | "done" | "error";
const R = 90, CX = 100, CY = 100, ARC = Math.PI * R;
const point = (frac: number, r: number): [number, number] => { const a = Math.PI * (1 - frac); return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** `<SizeTarget />`, `<SizeTarget file={blob} target="chat-image" library={mediaLibrary()} />`. */
export function SizeTarget(props: SizeTargetProps): Element {
  const L = <K extends keyof NonNullable<SizeTargetProps["labels"]>>(k: K): NonNullable<SizeTargetProps["labels"]>[K] | undefined => props.labels?.[k];
  const file = signal<Blob | null>(untrack(() => props.file) ?? null);
  const kind = computed(() => { const f = file(); return f ? kindOf(f) : null; });
  const presets = computed(() => (props.targets ?? TARGETS).filter((p) => { const k = kind(); return !k || !p.kinds || p.kinds.includes(k); }));
  const choice = signal<string>(untrack(() => props.target) ?? "");
  const custom = signal<number>(round1((untrack(() => props.customBytes) ?? 5_000_000) / 1_000_000));
  const preset = computed(() => presets().find((p) => p.id === choice()) ?? presets().find((p) => p.bytes != null && (!file() || p.bytes < file()!.size)) ?? presets()[0]);
  const targetBytes = computed(() => { const p = preset(); return p ? (p.bytes ?? Math.round((custom() || 0) * 1_000_000)) : 0; });
  const phase = signal<Phase>("idle");
  const progress = signal(0);
  const result = signal<CompressResult | null>(null);
  const error = signal<string | null>(null);
  const saved = signal(false);
  const urls: string[] = [];
  let ctrl: AbortController | null = null;
  const url = (b: Blob): string => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  onCleanup(() => { ctrl?.abort(); for (const u of urls) URL.revokeObjectURL(u); });

  function select(f: Blob | null): void {
    ctrl?.abort();
    file.set(f); result.set(null); error.set(null); saved.set(false); phase.set("idle"); progress.set(0);
  }
  effect(() => { const f = props.file; if (f !== undefined) untrack(() => select(f)); });

  // ---- the gauge: the shown size follows the file / result on the motion engine
  const current = computed(() => result()?.bytes ?? file()?.size ?? 0);
  const glide = track(() => current(), { duration: 900, easing: "expo" });
  const shown = (): number => (still(props.motion) ? current() : glide());
  const scale = computed(() => Math.max(file()?.size ?? 0, targetBytes(), 1) * 1.15);
  const over = (): boolean => current() > targetBytes();

  const gauge = (): Element => {
    const tick = (): string => { const fr = Math.min(1, targetBytes() / scale()); const [x1, y1] = point(fr, R - 14), [x2, y2] = point(fr, R + 12); return `M ${x1} ${y1} L ${x2} ${y2}`; };
    const path = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
    return h("div", {
      class: () => cx("m-sizet-gauge", over() ? "is-over" : file() ? "is-fit" : "is-empty"),
      role: "meter", "aria-label": () => L("gauge") ?? t`File size against the target`,
      "aria-valuemin": "0", "aria-valuemax": () => String(Math.round(scale())), "aria-valuenow": () => String(Math.round(current())),
      "aria-valuetext": () => (file() ? `${bytesText(current())} / ${bytesText(targetBytes())}` : L("empty") ?? t`No file`),
    },
      h("svg", { class: "m-sizet-svg", viewBox: "0 -6 200 112", "aria-hidden": "true" },
        h("path", { class: "m-sizet-track", d: path, "stroke-width": "16", fill: "none", "stroke-linecap": "round" }),
        h("path", { class: "m-sizet-zone", d: path, "stroke-width": "16", fill: "none", "stroke-dasharray": () => `${(Math.min(1, targetBytes() / scale()) * ARC).toFixed(1)} ${ARC.toFixed(1)}` }),
        h("path", { class: "m-sizet-fill", d: path, "stroke-width": "10", fill: "none", "stroke-linecap": "round", "stroke-dasharray": () => `${(Math.min(1, shown() / scale()) * ARC).toFixed(1)} ${ARC.toFixed(1)}` }),
        h("path", { class: "m-sizet-tick", d: tick, "stroke-width": "3", "stroke-linecap": "round" })),
      h("div", { class: "m-sizet-read" },
        h("strong", { class: "m-sizet-now" }, () => (file() ? bytesText(shown()) : "—")),
        h("span", { class: "m-sizet-of" }, () => `${L("of") ?? t`target`} ${bytesText(targetBytes())}`),
        () => (file() ? h(Badge, { class: "m-sizet-state", tone: over() ? "danger" : "success", dot: true }, over() ? L("over") ?? t`Over the target` : L("fits") ?? t`Fits`) : null)));
  };

  const run = async (): Promise<void> => {
    const f = untrack(file);
    if (!f || untrack(phase) === "working") return;
    ctrl?.abort();
    const c = new AbortController();
    ctrl = c;
    phase.set("working"); progress.set(0); error.set(null); saved.set(false); result.set(null);
    try {
      const fn = props.compress ?? compressTo;
      const r = await fn(f, {
        ...props.options, targetBytes: untrack(targetBytes), prefer: props.prefer, maxWidth: props.maxWidth, maxHeight: props.maxHeight, signal: c.signal,
        onProgress: (p) => { if (ctrl === c) progress.set(clamp(p, 0, 1)); },
      });
      if (ctrl !== c) return;
      result.set(r); progress.set(1); phase.set("done");
      props.onDone?.(r);
    } catch (e) {
      if (ctrl !== c) return;
      if ((e as { name?: string } | null)?.name === "AbortError") { phase.set("idle"); return; }
      error.set(errorText(e)); phase.set("error");
      props.onError?.(e);
    }
  };
  const cancel = (): void => { ctrl?.abort(); ctrl = null; phase.set("idle"); progress.set(0); };

  const name = (): string => {
    const f = file(), r = result();
    const base = ((f as File | null)?.name ?? "file").replace(/\.[^.]+$/, "");
    const ext = (r?.type || f?.type || "").split("/")[1]?.split(";")[0]?.replace("jpeg", "jpg") ?? "bin";
    return `${base}-${t`small`}.${ext}`;
  };
  const save = async (): Promise<void> => {
    const r = untrack(result);
    if (!r || !props.library) return;
    await props.library.add(r.blob, { name: name(), source: { from: "size-target" } });
    saved.set(true);
  };
  const doDownload = (): void => {
    const r = untrack(result);
    if (!r) return;
    const a = h("a", { href: url(r.blob), download: name(), class: "m-sr-only" }) as HTMLAnchorElement;
    a.click();
  };

  const presetOptions = (): { value: string; label: string; hint?: string }[] => presets().map((p) => ({ value: p.id, label: p.bytes == null ? L("custom") ?? t(p.label) : `${t(p.label)} · ${bytesText(p.bytes)}` }));

  const resultCard = (): unknown => {
    const r = result();
    const f = file();
    if (!r || !f) return null;
    const pct = Math.max(0, Math.round((1 - r.ratio) * 100));
    const img = kindOf(f) === "image";
    return h(Card, { class: "m-sizet-result", title: L("result") ?? t`Result` },
      img && props.compare !== false ? h(BeforeAfter, {
        class: "m-sizet-compare", ratio: r.width && r.height ? `${r.width} / ${r.height}` : undefined, hint: !still(props.motion),
        before: h(Picture, { src: url(f), alt: L("before") ?? t`Before`, fit: "contain" }), after: h(Picture, { src: url(r.blob), alt: L("after") ?? t`After`, fit: "contain" }),
        beforeLabel: `${L("before") ?? t`Before`} · ${bytesText(f.size)}`, afterLabel: `${L("after") ?? t`After`} · ${bytesText(r.bytes)}`,
      }) : null,
      h("div", { class: "m-sizet-sum" },
        h("span", { class: "m-sizet-from" }, bytesText(r.original)), h("span", { class: "m-sizet-arrow", "aria-hidden": "true" }, "→"), h("strong", { class: "m-sizet-to" }, bytesText(r.bytes)),
        h(Badge, { class: "m-sizet-ratio", tone: r.fits ? "success" : "warn", variant: "solid" }, L("smaller")?.(pct) ?? t`${pct}% smaller`)),
      h("dl", { class: "m-sizet-facts" },
        r.width ? [h("dt", {}, t`Size`), h("dd", {}, `${r.width} × ${r.height}`)] : null,
        r.bitrate ? [h("dt", {}, L("bitrate") ?? t`Bitrate`), h("dd", {}, `${Math.round(r.bitrate / 1000)} kbps`)] : [h("dt", {}, L("quality") ?? t`Quality`), h("dd", {}, `${Math.round(r.quality * 100)}%`)],
        r.codec ? [h("dt", {}, t`Codec`), h("dd", {}, r.codec)] : null,
        [h("dt", {}, L("passes") ?? t`Passes`), h("dd", {}, String(r.passes))]),
      h("div", { class: "m-sizet-actions" },
        props.download === false ? null : h(Button, { class: "m-sizet-download", icon: downloadIcon, onClick: doDownload }, L("download") ?? t`Download`),
        props.library ? h(Button, { class: "m-sizet-save", variant: "secondary", icon: saveIcon, disabled: saved, onClick: () => { void save(); } }, () => (saved() ? L("saved") ?? t`Saved` : L("save") ?? t`Save to library`)) : null));
  };

  return h("div", { class: () => cx("m-sizet", val(props.class)), role: "group", "aria-label": () => L("title") ?? t`Compress to a size` },
    h(FileUpload, { class: "m-sizet-file", get accept() { return props.accept ?? "image/*,video/*,audio/*"; }, preview: false, label: () => L("drop") ?? t`Drop a photo, video or sound, or click to choose`, onChange: (v: unknown) => select((v as Blob | null) ?? null) }),
    h("div", { class: "m-sizet-stage" },
      gauge(),
      h("div", { class: "m-sizet-side" },
        h("span", { class: "m-sizet-label" }, () => L("target") ?? t`Target`),
        h(ChoicePicker, { class: "m-sizet-presets", kind: "chips" as const, "aria-label": L("target") ?? t`Target`, options: presetOptions, get value() { return preset()?.id ?? null; }, onChange: (v: unknown) => choice.set(String(v ?? "")) }),
        () => (preset()?.bytes == null ? h("label", { class: "m-sizet-custom" },
          h(NumberInput, { class: "m-sizet-custom-input", value: custom, min: 0.01, step: 0.1, decimals: 2, "aria-label": L("custom") ?? t`Custom size` }),
          h("span", { class: "m-sizet-unit" }, () => L("customUnit") ?? "MB")) : null),
        h("div", { class: "m-sizet-run" },
          () => (phase() === "working"
            ? [h(ProgressRing, { value: () => Math.round(progress() * 100), size: 52, thickness: 6, color: "primary", label: L("working") ?? t`Compressing`, format: (v: unknown) => `${v}%` }),
              h(Button, { class: "m-sizet-cancel", variant: "ghost", onClick: cancel }, L("cancel") ?? t`Cancel`)]
            : h(Button, { class: "m-sizet-go", variant: "primary", disabled: () => !file() || !(targetBytes() > 0), onClick: () => { void run(); } },
              () => (phase() === "done" ? L("again") ?? t`Compress again` : L("compress") ?? t`Compress`)))),
        () => (error() ? h("p", { class: "m-sizet-error m-field-error", role: "alert" }, error()) : null))),
    resultCard) as Element;
}
