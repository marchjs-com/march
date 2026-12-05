// DropZone (march/files): one place that takes whatever people bring: files dropped on it, files and screenshots
// pasted into it (Ctrl / ⌘ + V), text and links dropped or pasted, or files picked with its Browse button. With `page`
// the whole window becomes the target while files are dragged over it (a veil says where they go). Wrong types and
// files that are too big are refused with a reason; what was taken is confirmed in words and with a short animation.
//
// READ prop onFiles, onText, onUrl, accept, multiple, maxSize, paste, page, browse, title, hint, icon, labels, disabled
// STATE over, pageOver, status (idle | taken | refused), message
// DROP files (dropzone behavior: counted enter / leave, accept), text / links (own drop listener, never files)
// ON paste (files, images, text, links) on the zone, or on the page with paste="page"
// LISTEN window dragenter with files (page) → the veil (Portal "fx") that is a dropzone itself
// COMPOSE Button (Browse), Portal (the page veil)
// ANIMATE icon lift while over, a pop when taken, a shake when refused (play), unless still(motion)
// ARIA live status
// TRANSLATE every text
import "./drop-zone.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal } from "../../../dom/portal.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { dropzone, accepts } from "../../../behaviors/dropzone/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { upload } from "../../../icons/glyphs/upload.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { alertCircle } from "../../../icons/glyphs/alertCircle.ts";
import { svgIcon } from "../../../icons/svg.ts";
import type { IconProp } from "../../../icons/types.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface DropZoneLabels {
  title?: string | undefined;
  hint?: string | undefined;
  browse?: string | undefined;
  /** Shown while something is dragged over it. */
  over?: string | undefined;
  /** The page veil's text. */
  page?: string | undefined;
  taken?: ((files: number) => string) | undefined;
  text?: string | undefined;
  link?: string | undefined;
  wrongType?: ((name: string) => string) | undefined;
  tooBig?: ((name: string, max: string) => string) | undefined;
  /** The zone's accessible name. */
  label?: string | undefined;
}

export interface DropZoneProps {
  /** Files dropped, pasted or picked (only the ones that pass `accept` and `maxSize`). @tr Bırakılan, yapıştırılan ya da seçilen dosyalar (yalnız `accept` ve `maxSize`'tan geçenler). */
  onFiles?: Handler<[files: File[]]> | undefined;
  /** Text dropped or pasted (when given; otherwise text is left alone). @tr Bırakılan ya da yapıştırılan metin (verilirse; yoksa metne dokunulmaz). */
  onText?: Handler<[text: string]> | undefined;
  /** A link dropped or pasted (an http(s) address alone); without it links go to onText. @tr Bırakılan ya da yapıştırılan bir bağlantı (yalnız bir http(s) adresi); yoksa bağlantılar onText'e gider. */
  onUrl?: Handler<[url: string]> | undefined;
  /** Refused files with the reason. @tr Reddedilen dosyalar ve nedeni. */
  onReject?: Handler<[files: File[], reason: "type" | "size"]> | undefined;
  /** Like <input accept>: "image/*,.pdf". @tr <input accept> gibi: "image/*,.pdf". */
  accept?: MaybeFn<string | undefined>;
  /** More than one file (default true). @tr Birden çok dosya (varsayılan true). */
  multiple?: boolean | undefined;
  /** Largest file in bytes. @tr En büyük dosya, bayt. */
  maxSize?: MaybeFn<number | undefined>;
  /** Paste: "zone" (default: while focus is in the zone), "page" (anywhere on the page) or false. @tr Yapıştırma: "zone" (varsayılan: odak alandayken), "page" (sayfanın her yerinde) ya da false. */
  paste?: "zone" | "page" | false | undefined;
  /** The whole window takes files while they are dragged over it (a veil shows it). @tr Dosyalar üzerinde sürüklenirken tüm pencere onları alır (bir perde gösterir). */
  page?: boolean | undefined;
  /** The Browse button (default true). @tr Gözat düğmesi (varsayılan true). */
  browse?: boolean | undefined;
  /** "md" (default: a tall area) or "sm" (one row). @tr "md" (varsayılan: yüksek bir alan) ya da "sm" (tek satır). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** The icon (default an upload arrow); false: none. @tr Simge (varsayılan yükleme oku); false: yok. */
  icon?: IconProp;
  /** Own texts. @tr Kendi metinler. */
  labels?: DropZoneLabels | undefined;
  /** Off. @tr Kapalı. */
  disabled?: MaybeFn<boolean | undefined>;
  /** false / "none": no lift, pop or shake (reduced motion does the same). @tr false / "none": kalkma, zıplama ya da sallanma yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
  /** Own content inside the zone, under the texts. @tr Alanın içinde, metinlerin altında kendi içeriğin. */
  children?: unknown;
}

const URL_RE = /^https?:\/\/\S+$/i;
const hasType = (dt: DataTransfer | null | undefined, type: string): boolean => !!dt?.types && Array.from(dt.types as ArrayLike<string>).includes(type);

/** `<DropZone accept="image/*" onFiles={(f) => upload(f)} onUrl={(u) => addLink(u)} page />` */
export function DropZone(props: DropZoneProps): Element {
  const L = (): DropZoneLabels => props.labels ?? {};
  const over = signal(false), pageOver = signal(false), status = signal<"idle" | "taken" | "refused">("idle"), message = signal("");
  const off = (): boolean => !!val(props.disabled);
  let icon!: HTMLElement, zone!: HTMLElement, input!: HTMLInputElement, reset: ReturnType<typeof setTimeout> | undefined;

  const say = (s: "taken" | "refused", text: string): void => {
    status.set(s); message.set(text);
    if (!still(props.motion)) play(icon, s === "taken" ? { transform: ["scale(.6)", "scale(1.15)", "scale(1)"] } : { transform: ["translateX(0)", "translateX(-6px)", "translateX(6px)", "translateX(-3px)", "translateX(0)"] }, { duration: s === "taken" ? 420 : 380, easing: "out" });
    clearTimeout(reset);
    reset = later(() => status.set("idle"), 2600);
  };
  const take = (files: File[]): void => {
    if (off() || !files.length) return;
    const max = val(props.maxSize), acc = val(props.accept);
    const wrong = files.filter((f) => !accepts(f, acc)), big = files.filter((f) => accepts(f, acc) && max != null && f.size > max);
    let ok = files.filter((f) => !wrong.includes(f) && !big.includes(f));
    if (props.multiple === false) ok = ok.slice(0, 1);
    if (wrong.length) props.onReject?.(wrong, "type");
    if (big.length) props.onReject?.(big, "size");
    if (ok.length) { props.onFiles?.(ok); say("taken", L().taken?.(ok.length) ?? (ok.length === 1 ? t`1 file added` : t`${ok.length} files added`)); }
    else if (wrong.length) say("refused", L().wrongType?.(wrong[0]!.name) ?? t`${wrong[0]!.name} is not a file this place takes`);
    else if (big.length) say("refused", L().tooBig?.(big[0]!.name, applyPipe("bytes", max)) ?? t`${big[0]!.name} is bigger than ${applyPipe("bytes", max)}`);
  };
  const takeText = (text: string): boolean => {
    const s = text.trim();
    if (!s || off()) return false;
    if (props.onUrl && URL_RE.test(s)) { props.onUrl(s); say("taken", L().link ?? t`Link added`); return true; }
    if (props.onText) { props.onText(s); say("taken", L().text ?? t`Text added`); return true; }
    return false;
  };
  const onPaste = (e: ClipboardEvent): void => {
    if (off()) return;
    const target = e.target as Element | null;
    // a paste into a field of the page stays the field's (unless it is the zone's own)
    if (target?.closest?.("input, textarea, [contenteditable='true'], [contenteditable='']") && !zone.contains(target)) return;
    const dt = e.clipboardData, files = dt?.files ? Array.from(dt.files) : [];
    if (files.length) { e.preventDefault(); take(files); return; }
    const text = dt?.getData("text/plain") ?? "";
    if (text && takeText(text)) e.preventDefault();
  };

  icon = h("span", { class: "m-dz-icon", "aria-hidden": "true" }, () => {
    const s = status();
    if (s === "taken") return svgIcon(check, "m-svg");
    if (s === "refused") return svgIcon(alertCircle, "m-svg");
    return props.icon === false ? null : ownIcon(props.icon, upload);
  }) as HTMLElement;
  input = h("input", { type: "file", class: "m-dz-input", tabindex: "-1", "aria-hidden": "true", accept: () => val(props.accept) ?? null, multiple: props.multiple !== false,
    onChange: () => { take(Array.from(input.files ?? [])); input.value = ""; } }) as HTMLInputElement;

  zone = h("div", {
    class: () => cx("m-dz", `m-dz-${val(props.size) ?? "md"}`, over() && "is-over", status() !== "idle" && `is-${status()}`, off() && "is-disabled", val(props.class)),
    role: "group", tabindex: () => (off() ? "-1" : "0"), "aria-label": () => L().label ?? L().title ?? t`Drop files here`, "aria-disabled": () => (off() ? "true" : null),
  },
    icon,
    h("div", { class: "m-dz-text" },
      h("p", { class: "m-dz-title" }, () => (over() ? L().over ?? t`Drop to add` : L().title ?? t`Drop files here`)),
      h("p", { class: "m-dz-hint" }, () => L().hint ?? (props.paste === false ? t`or pick them` : t`or paste them with Ctrl / ⌘ + V`))),
    props.browse === false ? null : h(Button, { class: "m-dz-browse", size: "sm", variant: "secondary", disabled: off, onClick: () => input.click() }, () => L().browse ?? t`Browse`),
    input,
    props.children,
    h("p", { class: "m-dz-status", role: "status", "aria-live": "polite" }, message)) as HTMLElement;

  onCleanup(dropzone(zone, { onFiles: take, onOver: (o) => { over.set(o); if (o && !still(props.motion)) play(icon, { transform: ["translateY(0)", "translateY(-6px)"] }, { duration: 220, easing: "out", fill: "forwards" }); else play(icon, { transform: ["translateY(0)"] }, { duration: 1 }); }, disabled: off }));
  // text and links: their own drop (dropzone takes files only)
  if (props.onText || props.onUrl) {
    onCleanup(on<DragEvent>(zone, "dragover", (e) => { if (!off() && !hasType(e.dataTransfer, "Files") && (hasType(e.dataTransfer, "text/plain") || hasType(e.dataTransfer, "text/uri-list"))) e.preventDefault(); }));
    onCleanup(on<DragEvent>(zone, "drop", (e) => {
      if (hasType(e.dataTransfer, "Files")) return;
      const text = e.dataTransfer?.getData("text/uri-list") || e.dataTransfer?.getData("text/plain") || "";
      if (text && takeText(text.split("\n").find((l) => l && !l.startsWith("#")) ?? text)) e.preventDefault();
    }));
  }
  const pasteOn = props.paste ?? "zone";
  if (pasteOn === "zone") onCleanup(on<ClipboardEvent>(zone, "paste", onPaste));
  else if (pasteOn === "page") onCleanup(on<ClipboardEvent>(globalThis.document, "paste", onPaste));
  // the page veil: shown when files enter the window, a dropzone of its own
  if (props.page) {
    onCleanup(on<DragEvent>(globalThis.window, "dragenter", (e) => { if (!off() && hasType(e.dataTransfer, "Files")) pageOver.set(true); }));
    effect(() => {
      if (!pageOver()) return;
      untrack(() => {
        const veil = h("div", { class: "m-dz-veil", "aria-hidden": "true" }, h("div", { class: "m-dz-veil-card" }, svgIcon(upload, "m-svg m-dz-veil-icon"), h("p", null, L().page ?? L().over ?? t`Drop to add`))) as HTMLElement;
        onCleanup(dropzone(veil, { onFiles: (f) => { pageOver.set(false); take(f); }, onOver: (o) => { if (!o) pageOver.set(false); } }));
        // the drag may already be over the veil when it appears: a leave without an enter still hides it
        onCleanup(on<DragEvent>(veil, "dragover", (e) => e.preventDefault()));
        if (!still(props.motion)) play(veil, { opacity: [0, 1] }, { duration: 160 });
        h(Portal, { layer: "fx", target: "page", children: veil });
      });
    });
  }
  onCleanup(() => clearTimeout(reset));
  return zone;
}
