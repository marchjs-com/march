// ShareOutputs: one picture or video → every size it is shared in, at once. Folder: src/components/library/share-outputs/.
//   <ShareOutputs source={blob} library={mediaLibrary()} bind:selected={$ids} bind:focus={$focus} onDone={(outs) => …} />
// Pick the source (or choose it from a library), pick the sizes as live preview tiles (story, posts, covers, video,
// sending), drag the focal point on the source and watch every crop follow, pick cover / contain / blur-fill, then one
// "Create all" button renders them (march/media-lib/share) with a ring per output; the results can be downloaded,
// shared through the system sheet, or saved back to the library with the source as attribution.
import "./share-outputs.css";
import { signal, computed, effect, untrack, batch, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, setStyle, type ClassProp, type MaybeFn } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { glyph } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { formatCount, formatDuration, errorText } from "../../../ui/format.ts";
import { track as trackPointer, arrowStep } from "../../../behaviors/drag/index.ts";
import { track as follow } from "../../../motion/engine/value.ts";
import { still, motionPreset, type MotionPresetName } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { flip } from "../../../motion/flip.ts";
import { Card } from "../../data/card/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Media } from "../../media/media/index.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { send } from "../../../icons/glyphs/send.ts";
import { save } from "../../../icons/glyphs/save.ts";
import { folder } from "../../../icons/glyphs/folder.ts";
import { image } from "../../../icons/glyphs/image.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import {
  SHARE_TEMPLATES, resolveTemplates, fitCrop, outputSize, renderOutputs, shareFiles, downloadOutput, outputName, sourcePreview,
  type ShareTemplate, type ShareSource, type ShareOutput, type ShareGroup, type FitMode, type ShareEncoder, type CropRect, type Size,
} from "../../../media-lib/share.ts";
import type { MediaAsset, MediaLibrary } from "../../../media-lib/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A focal point, 0–1 of the source. */
export interface FocusPoint { x: number; y: number }

/** Own texts; each falls back to the built-in one. */
export interface ShareOutputsLabels {
  root?: string; source?: string; empty?: string; choose?: string; focus?: string; focusHint?: string; mode?: string;
  cover?: string; contain?: string; blurFill?: string; safeArea?: string; templates?: string;
  story?: string; post?: string; covers?: string; video?: string; custom?: string;
  /** "Create all ({0})": `{0}` is the count. */
  create?: string; cancel?: string; working?: string; results?: string; download?: string; share?: string;
  shareAll?: string; save?: string; saved?: string; part?: string; error?: string;
}

/** The animations: each `false` (off), a preset or your own function. */
export interface ShareOutputsMotion {
  /** Tiles glide to their new places when the selection changes (FLIP); your own `(tiles, change) => void` must call change(). */
  reflow?: false | ((tiles: Element[], change: () => void) => void) | undefined;
  /** Previews follow the focal point on a spring: `false` jumps, an object tunes the spring. */
  glide?: false | { stiffness?: number | undefined; damping?: number | undefined } | undefined;
  /** Results cascade in: a preset ("rise", "pop", "fade", "slide"), your own `(el, index) => unknown`, or `false`. */
  results?: false | MotionPresetName | ((el: Element, index: number) => unknown) | undefined;
}

export interface ShareOutputsProps {
  /** The picture or video: a Blob / File, an <img>, <video> or <canvas>, or `{ asset, library }`. @tr Resim ya da video: bir Blob / File, bir <img>, <video> ya da <canvas>, ya da `{ asset, library }`. */
  source?: MaybeFn<ShareSource | null | undefined>;
  /** A media library: adds "Choose from library" (library.pick) and "Save to library" (library.add). @tr Bir medya kitaplığı: "Kitaplıktan seç" (library.pick) ve "Kitaplığa kaydet" (library.add) eklenir. */
  library?: MediaLibrary | undefined;
  /** The sizes offered: template ids and / or your own ShareTemplate objects (default every built-in one). @tr Sunulan boyutlar: şablon kimlikleri ve / veya kendi ShareTemplate nesnelerin (varsayılan yerleşiklerin hepsi). */
  templates?: readonly (string | ShareTemplate)[] | undefined;
  /** Ids of the chosen templates (`bind:selected`). @tr Seçili şablonların kimlikleri (`bind:selected`). */
  selected?: readonly string[] | Signal<readonly string[]> | undefined;
  /** Writes the selection back (set by `bind:selected`). @tr Seçimi geri yazar (`bind:selected` bunu verir). */
  setSelected?: ((v: readonly string[]) => void) | undefined;
  /** The focal point, 0–1 of the source (`bind:focus`; default the center). @tr Odak noktası, kaynağın 0–1'i (`bind:focus`; varsayılan orta). */
  focus?: FocusPoint | Signal<FocusPoint> | undefined;
  /** Writes the focal point back (set by `bind:focus`). @tr Odak noktasını geri yazar (`bind:focus` bunu verir). */
  setFocus?: ((v: FocusPoint) => void) | undefined;
  /** How the source fills each size: "cover" (crop, default), "contain" (bars) or "blur-fill" (blurred copy behind). @tr Kaynağın her boyutu nasıl doldurduğu: "cover" (kırp, varsayılan), "contain" (şeritler) ya da "blur-fill" (arkada bulanık kopya). */
  mode?: FitMode | Signal<FitMode> | undefined;
  /** Writes the mode back (set by `bind:mode`). @tr Kipi geri yazar (`bind:mode` bunu verir). */
  setMode?: ((v: FitMode) => void) | undefined;
  /** Shows the edges an app's own buttons cover on the tiles that have them (default false). @tr Uygulamanın kendi düğmelerinin örttüğü kenarları, bu bilgisi olan karolarda gösterir (varsayılan false). */
  safeArea?: boolean | Signal<boolean> | undefined;
  /** Writes the safe-area switch back (set by `bind:safeArea`). @tr Güvenli alan anahtarını geri yazar (`bind:safeArea` bunu verir). */
  setSafeArea?: ((v: boolean) => void) | undefined;
  /** Color of the bars in "contain" mode (default black). @tr "contain" kipindeki şeritlerin rengi (varsayılan siyah). */
  background?: MaybeFn<string | undefined>;
  /** Seconds of a video to use, [start, end]. @tr Videonun kullanılacak saniyeleri, [başlangıç, bitiş]. */
  trim?: MaybeFn<readonly [number, number] | undefined>;
  /** Records the video outputs (default MediaRecorder; the codec module gives a WebCodecs one). @tr Video çıktılarını kaydeder (varsayılan MediaRecorder; codec modülü WebCodecs ile olanı verir). */
  encoder?: ShareEncoder | undefined;
  /** Title (and text) of the system share sheet. @tr Sistem paylaşım sayfasının başlığı (ve metni). */
  shareText?: { title?: string | undefined; text?: string | undefined } | undefined;
  /** Called with every output once "Create all" is done. @tr "Hepsini oluştur" bitince bütün çıktılarla çağrılır. */
  onDone?: ((outputs: ShareOutput[]) => void) | undefined;
  /** Called when an output is saved to the library. @tr Bir çıktı kitaplığa kaydedilince çağrılır. */
  onSave?: ((asset: MediaAsset, output: ShareOutput) => void) | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: ShareOutputsLabels | undefined;
  /** Motion: `false` stills everything; an object switches off or replaces each animation (reflow, glide, results). @tr Hareket: `false` hepsini durdurur; bir nesne her animasyonu kapatır ya da değiştirir (reflow, glide, results). */
  motion?: MaybeFn<boolean | "none" | ShareOutputsMotion | undefined>;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const GROUPS: readonly ShareGroup[] = ["story", "post", "cover", "video", "custom"];
const DEFAULT_PICK = ["story", "post-square", "post-portrait", "cover-wide"];
const MB = 1024 * 1024;
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** Bytes as "820 kB" / "3.4 MB" (Intl units through formatCount). */
export function formatBytes(n: number): string {
  return n < MB
    ? formatCount(Math.max(1, Math.round(n / 1024)), { decimals: 0, format: { style: "unit", unit: "kilobyte" } })
    : formatCount(n / MB, { decimals: 1, format: { style: "unit", unit: "megabyte" } });
}

/** The CSS transform that shows `rect` of the source in a box: the image fills the box, then is scaled and moved. */
export function cropTransform(rect: CropRect, src: Size): string {
  if (!(rect.w > 0 && rect.h > 0 && src.w > 0 && src.h > 0)) return "none";
  return `scale(${r3(src.w / rect.w)}, ${r3(src.h / rect.h)}) translate(${r3((-rect.x / src.w) * 100)}%, ${r3((-rect.y / src.h) * 100)}%)`;
}

/**
 * A prop the component also changes itself: follows the prop (a value, a getter or a signal) and keeps its own value
 * when the prop is a plain getter without a setter, so the built-in controls work with or without `bind:`.
 */
function mirror<T>(read: () => T | Signal<T> | undefined, def: T, write: (v: T) => void): [get: () => T, set: (v: T) => void] {
  const now = (): T | undefined => { const v = read(); return typeof v === "function" ? (v as Signal<T>)() : v; };
  const own = signal<T>(untrack(now) ?? def, { equals: false });
  effect(() => { const v = now(); if (v !== undefined) untrack(() => own.set(v)); });
  return [own, (v: T) => {
    const p = untrack(read);
    if (typeof p === "function" && "set" in p) (p as Signal<T>).set(v);
    own.set(v);
    write(v);
  }];
}

interface Preview { url: string; kind: "image" | "video"; width: number; height: number; duration?: number | undefined; revoke(): void }
interface Result { id: string; out: ShareOutput; url: string; saved: Signal<boolean> }

/** Every share size from one source: `<ShareOutputs source={blob} bind:selected={$ids} onDone={…} />`. */
export function ShareOutputs(props: ShareOutputsProps): unknown {
  const id = uid("m-share");
  const L = (): ShareOutputsLabels => props.labels ?? {};
  const M = (): ShareOutputsMotion => { const m = val(props.motion); return m && typeof m === "object" ? m : {}; };
  const all = computed(() => resolveTemplates(props.templates));
  const [sel, setSel] = mirror<readonly string[]>(() => props.selected, untrack(() => DEFAULT_PICK.filter((x) => all().some((t) => t.id === x))), (v) => props.setSelected?.(v));
  const [focus, setFocus] = mirror<FocusPoint>(() => props.focus, { x: 0.5, y: 0.5 }, (v) => props.setFocus?.(v));
  const [mode, setMode] = mirror<FitMode>(() => props.mode, "cover", (v) => props.setMode?.(v));
  const [safe, setSafe] = mirror<boolean>(() => props.safeArea, false, (v) => props.setSafeArea?.(v));
  const chosen = computed(() => all().filter((t) => sel().includes(t.id)));

  // ------------------------------------------------------------------ the source and its still
  const picked = signal<{ asset: MediaAsset; library: MediaLibrary } | null>(null);
  const source = (): ShareSource | null => picked() ?? val(props.source) ?? null;
  const preview = signal<Preview | null>(null);
  const failed = signal<string | null>(null);
  let gen = 0;
  effect(() => {
    const s = source(), n = ++gen;
    untrack(() => { preview.peek()?.revoke(); preview.set(null); failed.set(null); });
    if (s) sourcePreview(s).then((p) => { if (n === gen) preview.set(p); else p.revoke(); }, (e) => { if (n === gen) failed.set(errorText(e)); });
  });
  onCleanup(() => { gen++; preview.peek()?.revoke(); });
  const srcSize = (): Size | null => { const p = preview(); return p && p.width && p.height ? { w: p.width, h: p.height } : null; };

  // the previews follow the focus on a spring (unless motion is off): the pointer moves the dot, the crops glide after
  const glideOpt = untrack(() => M().glide);
  const glided = glideOpt === false ? null : follow(() => { const f = focus(); return [f.x, f.y]; }, { spring: { stiffness: glideOpt?.stiffness ?? 220, damping: glideOpt?.damping ?? 24 } });
  const shown = (): FocusPoint => {
    if (!glided || still(props.motion)) return focus();
    const v = glided();
    return { x: v[0]!, y: v[1]! };
  };

  // ------------------------------------------------------------------ the stage: source + focal point
  const active = signal<string | null>(null);
  const dot = h("span", { class: "m-share-dot", "aria-hidden": "true" }) as HTMLElement;
  const rectEl = h("span", { class: "m-share-rect", "aria-hidden": "true" }) as HTMLElement;
  const move = (x: number, y: number): void => setFocus({ x: r3(clamp(x, 0, 1)), y: r3(clamp(y, 0, 1)) });
  const stage = h("div", {
    class: () => cx("m-share-stage", !preview() && "is-empty"), dir: "ltr", tabindex: () => (preview() ? "0" : "-1"),
    role: "group", "aria-roledescription": () => L().focus ?? t`focal point`, "aria-describedby": `${id}-hint`,
    "aria-label": () => `${L().source ?? t`Source`}: ${Math.round(focus().x * 100)}% · ${Math.round(focus().y * 100)}%`,
    onKeyDown: (e: KeyboardEvent) => {
      const s = preview() ? arrowStep(e) : null;
      if (!s) return;
      e.preventDefault();
      const f = focus();
      if (s.home || s.end) move(0.5, 0.5); else move(f.x + s.dx * 0.01, f.y + s.dy * 0.01);
    },
  },
  () => (preview() ? h("img", { class: "m-share-src", src: preview()!.url, alt: "", draggable: "false" }) : h("span", { class: "m-share-empty" }, glyph(image), h("span", null, () => failed() ?? L().empty ?? t`Pick a picture or a video`))),
  rectEl, dot,
  () => (preview()?.kind === "video" ? h(Badge, { class: "m-share-len", size: "xs", variant: "solid" }, formatDuration((preview()!.duration ?? 0) * 1000)) : null)) as HTMLElement;
  trackPointer(stage, { onStart: () => (preview() ? undefined : false), onMove: (p) => move(p.x, p.y) });
  effect(() => {
    const p = srcSize(), f = focus();
    setStyle(stage, { "--m-share-ar": p ? r3(p.w / p.h) : null, "--m-share-fx": f.x, "--m-share-fy": f.y });
  });
  // the crop of the tile under the pointer / focus, outlined on the source
  effect(() => {
    const p = srcSize(), a = active(), tpl = a ? all().find((x) => x.id === a) : null;
    if (!p || !tpl || tpl.keepAspect || mode() !== "cover") { rectEl.hidden = true; return; }
    const d = outputSize(tpl, p), r = fitCrop(p, d, { focus: shown(), mode: "cover" });
    rectEl.hidden = false;
    setStyle(rectEl, { "--m-share-rx": r.x / p.w, "--m-share-ry": r.y / p.h, "--m-share-rw": r.w / p.w, "--m-share-rh": r.h / p.h });
  });

  // ------------------------------------------------------------------ tiles
  const tilesBox = h("div", {
    class: "m-share-groups",
    onKeyDown: (e: KeyboardEvent) => { const to = roving(e, tiles(), { horizontal: true }); if (to) active.set(to.getAttribute("data-id")); },
  }) as HTMLElement;
  const tiles = (): HTMLElement[] => Array.from(tilesBox.querySelectorAll<HTMLElement>(".m-share-tile"));
  const reflow = (change: () => void): void => {
    const r = M().reflow;
    if (still(props.motion) || r === false) return change();
    if (typeof r === "function") return r(tiles(), change);
    flip(tiles(), change, { enter: false, duration: 320, easing: "expo" });
  };
  // FLIP moves only tiles it has seen: introduce them once they are drawn, so the first toggle glides too
  queueMicrotask(() => { if (!still(props.motion) && M().reflow === undefined) flip(tiles(), () => {}, { enter: false }); });
  const toggle = (tpl: ShareTemplate): void => {
    const on = sel().includes(tpl.id);
    const next = all().filter((x) => (x.id === tpl.id ? !on : sel().includes(x.id))).map((x) => x.id);
    reflow(() => setSel(next));
  };
  const groupName = (g: ShareGroup): string => ({ story: L().story ?? t`Stories`, post: L().post ?? t`Posts`, cover: L().covers ?? t`Covers`, video: L().video ?? t`Video`, custom: L().custom ?? t`Sending` })[g];
  const dims = (tpl: ShareTemplate): string => {
    const parts = [tpl.keepAspect ? `≤ ${Math.max(tpl.width, tpl.height)} px` : `${tpl.width} × ${tpl.height}`];
    if (tpl.maxDuration) parts.push(`≤ ${tpl.maxDuration} s`);
    if (tpl.maxBytes && tpl.keepAspect) parts.push(`≤ ${formatBytes(tpl.maxBytes)}`);
    return parts.join(" · ");
  };
  const tile = (tpl: ShareTemplate): Element => {
    const on = (): boolean => sel().includes(tpl.id);
    const bg = h("img", { class: "m-share-bgimg", alt: "", draggable: "false", src: () => preview()?.url ?? "" }) as HTMLElement;
    const fg = h("img", { class: "m-share-img", alt: "", draggable: "false", src: () => preview()?.url ?? "" }) as HTMLElement;
    const band = (side: "top" | "bottom" | "left" | "right"): Element => h("span", { class: `m-share-band m-share-band-${side}` });
    const frame = h("span", { class: () => cx("m-share-frame", `is-${mode()}`), dir: "ltr", "aria-hidden": "true" },
      h("span", { class: "m-share-bg" }, bg), fg,
      () => (safe() && tpl.safeArea ? h("span", { class: "m-share-safe" }, band("top"), band("bottom"), band("left"), band("right")) : null),
      h("span", { class: "m-share-check" }, glyph(check))) as HTMLElement;
    // the box: equal area for every aspect (width ∝ √ratio), the source's own aspect for keepAspect sizes
    effect(() => {
      const p = srcSize(), d = outputSize(tpl, p ?? { w: tpl.width, h: tpl.height }), sa = tpl.safeArea;
      setStyle(frame, {
        "aspect-ratio": `${d.w} / ${d.h}`, "--m-share-k": r3(Math.sqrt(d.w / d.h)), "--m-share-bars": val(props.background) ?? null,
        ...(sa ? { "--m-share-st": `${r3((sa.top / tpl.height) * 100)}%`, "--m-share-sb": `${r3((sa.bottom / tpl.height) * 100)}%`, "--m-share-sl": `${r3((sa.left / tpl.width) * 100)}%`, "--m-share-sr": `${r3((sa.right / tpl.width) * 100)}%` } : {}),
      });
    });
    // the crop: the image fills the box, a transform shows the part of it this size takes
    effect(() => {
      const p = srcSize();
      if (!p) return;
      const d = outputSize(tpl, p), f = shown(), m = mode();
      setStyle(fg, { transform: cropTransform(fitCrop(p, d, { focus: f, mode: m === "cover" ? "cover" : "contain" }), p) });
      if (m === "blur-fill") setStyle(bg, { transform: cropTransform(fitCrop(p, d, { focus: f, mode: "cover" }), p) });
    });
    return h("button", {
      type: "button", class: () => cx("m-share-tile", on() && "is-on"), "data-id": tpl.id, "aria-pressed": () => String(on()),
      tabindex: () => ((active() ?? chosen()[0]?.id ?? all()[0]?.id) === tpl.id ? "0" : "-1"),
      onClick: () => toggle(tpl), onFocus: () => active.set(tpl.id), onBlur: () => active.set(null),
      onPointerEnter: () => active.set(tpl.id), onPointerLeave: () => { if (globalThis.document?.activeElement?.getAttribute("data-id") !== tpl.id) active.set(null); },
    }, frame, h("span", { class: "m-share-name" }, () => t(tpl.label)), h("span", { class: "m-share-dims" }, dims(tpl)));
  };
  const groups = computed(() => GROUPS.map((g) => ({ g, items: all().filter((x) => x.group === g) })).filter((x) => x.items.length));
  tilesBox.append(h(For, { each: groups, key: "g", children: (it: () => { g: ShareGroup; items: ShareTemplate[] }) =>
    h("div", { class: "m-share-group", role: "group", "aria-labelledby": `${id}-g-${it().g}` },
      h("h4", { id: `${id}-g-${it().g}`, class: "m-share-gname" }, () => groupName(it().g)),
      h("div", { class: "m-share-tiles" }, h(For, { each: () => it().items, key: "id", children: (x: () => ShareTemplate) => tile(x()) }))) }) as Node);

  // ------------------------------------------------------------------ create all
  const busy = signal(false);
  const progress = signal<number[]>([]);
  const results = signal<Result[]>([]);
  const error = signal<string | null>(null);
  let ctrl: AbortController | null = null;
  const clear = (): void => { for (const r of results.peek()) URL.revokeObjectURL(r.url); results.set([]); };
  onCleanup(() => { ctrl?.abort(); clear(); });
  const resultsBox = h("div", { class: "m-share-results", role: "list", "aria-labelledby": `${id}-res` }) as HTMLElement;
  const cascade = (): void => {
    const r = M().results;
    if (r === false || still(props.motion)) return;
    resultsBox.querySelectorAll(".m-share-out").forEach((el, i) => {
      if (typeof r === "function") { r(el, i); return; }
      play(el, motionPreset(r ?? "rise", { y: 14 }), { duration: 360, delay: i * 55, easing: "expo" });
    });
  };
  const create = async (): Promise<void> => {
    const s = source(), list = chosen();
    if (!s || !list.length || busy.peek()) return;
    ctrl = new AbortController();
    batch(() => { busy.set(true); error.set(null); progress.set(list.map(() => 0)); clear(); });
    try {
      const cut = val(props.trim);
      const outs = await renderOutputs(s, list, {
        focus: untrack(focus), mode: untrack(mode), background: val(props.background), signal: ctrl.signal, encoder: props.encoder,
        ...(cut ? { trim: cut } : {}),
        onProgress: (p) => { const a = progress.peek().slice(); a[p.index] = p.progress; progress.set(a); },
      });
      results.set(outs.map((out, i) => ({ id: `${out.template.id}-${out.part ?? 0}-${i}`, out, url: URL.createObjectURL(out.blob), saved: signal(false) })));
      queueMicrotask(cascade);
      props.onDone?.(outs);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") error.set(errorText(e));
    } finally { busy.set(false); ctrl = null; }
  };
  const saveOne = async (r: Result): Promise<void> => {
    const lib = props.library;
    if (!lib || r.saved.peek()) return;
    const from = picked.peek()?.asset.id ?? ((): string | undefined => { const s = source(); return s && typeof s === "object" && "asset" in s ? s.asset.id : undefined; })();
    const asset = await lib.add(r.out.blob, { name: outputName(r.out), tags: ["share", r.out.template.id], source: { from: "share-outputs", ...(from ? { id: from } : {}) } });
    r.saved.set(true);
    props.onSave?.(asset, r.out);
  };
  const pick = async (): Promise<void> => {
    const lib = props.library;
    if (!lib) return;
    const [asset] = await lib.pick({ kind: ["image", "video"], multiple: false, title: L().choose ?? t`Choose from library` });
    if (asset) picked.set({ asset, library: lib });
  };
  const outLabel = (o: ShareOutput): string => `${t(o.template.label)}${o.part ? ` · ${L().part != null ? L().part!.replace("{0}", String(o.part)) : t`Part ${o.part}`}/${o.parts}` : ""}`;

  const modes = (): { value: FitMode; label: string }[] => [
    { value: "cover", label: L().cover ?? t`Fill` }, { value: "contain", label: L().contain ?? t`Fit` }, { value: "blur-fill", label: L().blurFill ?? t`Blur fill` },
  ];
  const n = (): number => chosen().length;
  resultsBox.append(h(For, { each: results, key: "id", children: (it: () => Result) => {
    const r = it(), video = r.out.blob.type.startsWith("video/");
    const over = !!r.out.template.maxBytes && r.out.blob.size > r.out.template.maxBytes;
    return h("div", { class: "m-share-out", role: "listitem" },
      h("div", { class: "m-share-outmedia" }, h(Media, { src: r.url, kind: video ? "video" : "image", alt: outLabel(r.out), controls: video, size: "sm" })),
      h("div", { class: "m-share-outinfo" },
        h("span", { class: "m-share-name" }, () => outLabel(r.out)),
        h("span", { class: "m-share-dims" }, `${r.out.width} × ${r.out.height}${r.out.duration ? ` · ${formatDuration(r.out.duration * 1000)}` : ""}`),
        h(Badge, { size: "xs", tone: over ? "danger" : "neutral" }, formatBytes(r.out.blob.size))),
      h("div", { class: "m-share-outact" },
        h(IconButton, { icon: glyph(download), size: "sm", label: () => L().download ?? t`Download`, onClick: () => downloadOutput(r.out) }),
        h(IconButton, { icon: glyph(send), size: "sm", label: () => L().share ?? t`Share`, onClick: () => void shareFiles([r.out], props.shareText ?? {}) }),
        props.library ? h(IconButton, { icon: glyph(save), size: "sm", pressed: r.saved, label: () => (r.saved() ? L().saved ?? t`Saved to library` : L().save ?? t`Save to library`), onClick: () => void saveOne(r) }) : null));
  } }) as Node);

  return h(Card, { as: "section", class: () => cx("m-share", busy() && "is-busy", val(props.class)), "aria-label": () => L().root ?? t`Share sizes`, "aria-busy": () => (busy() ? "true" : null) },
    h("div", { class: "m-share-top" },
      h("div", { class: "m-share-side" },
        stage,
        h("p", { id: `${id}-hint`, class: "m-share-hint" }, () => L().focusHint ?? t`Drag the point (or use the arrow keys) to keep it in every crop.`),
        h("div", { class: "m-share-controls" },
          props.library ? h(Button, { size: "sm", variant: "ghost", icon: glyph(folder), onClick: () => void pick() }, () => L().choose ?? t`Choose from library`) : null,
          h(ChoicePicker, { "aria-label": live(() => L().mode ?? t`Fit`), options: live(modes), value: live(mode), onChange: (v: unknown) => setMode(v as FitMode) }),
          h(IconButton, { icon: glyph(maximize), size: "sm", label: () => L().safeArea ?? t`Show safe areas`, pressed: safe, onClick: () => setSafe(!safe()) }))),
      h("div", { class: "m-share-pick", role: "group", "aria-label": () => L().templates ?? t`Sizes` }, tilesBox)),
    h("div", { class: "m-share-bar" },
      h(Button, { variant: "primary", icon: glyph(sparkles), loading: busy, disabled: () => !n() || !preview() || busy(), onClick: () => void create() },
        () => (L().create != null ? L().create!.replace("{0}", String(n())) : t`Create all (${n()})`)),
      () => (busy() ? h(Button, { variant: "ghost", size: "sm", onClick: () => ctrl?.abort() }, () => L().cancel ?? t`Cancel`) : null),
      () => (error() ? h("p", { class: "m-share-error", role: "alert" }, `${L().error ?? t`Could not create the files`}: ${error()}`) : null)),
    () => (busy() ? h("div", { class: "m-share-rings", role: "status", "aria-label": () => L().working ?? t`Creating` },
      chosen().map((tpl, i) => h("div", { class: "m-share-ring" },
        h(ProgressRing, { value: () => Math.round((progress()[i] ?? 0) * 100), size: 44, thickness: 5, label: () => t(tpl.label), format: (v: number) => `${v}` }),
        h("span", null, () => t(tpl.label))))) : null),
    () => (results().length ? h("h4", { id: `${id}-res`, class: "m-share-rhead" },
      h("span", null, () => L().results ?? t`Ready`),
      h(Button, { size: "sm", variant: "ghost", icon: glyph(send), onClick: () => void shareFiles(results().map((r) => r.out), props.shareText ?? {}) }, () => L().shareAll ?? t`Share all`)) : null),
    resultsBox);
}

export { SHARE_TEMPLATES };
export type { ShareTemplate, ShareOutput, ShareSource, FitMode };
