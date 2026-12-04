// VideoEditor (march/media): the friendly, quick video editor of a creator (phone or desktop). Folder:
// src/components/media/video-editor/.
//   <VideoEditor files={picked} encoder={webCodecsEncoder} effects={{ list: vfxEffectList, render: vfxEffects() }} />
// A program monitor (VideoViewer) over the timeline (MediaTimeline) in a resizable split, a side panel with the media
// bin, text presets, the clip inspector and the effects of a clip, and a top bar with the project name, undo / redo,
// the aspect switch, versions, the project file and Export (a dialog running march/studio/render's exportVideo).
// Every edit goes through `studio.do(...)`: one undo step, one co-editing operation. ProVideoEditor builds on the
// same parts; this one stays open through slots, extra panels and `onReady` ({ studio, transport, timeline, viewer }).
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop studio, project, transport, files, library, effects, encoder, recorder, audio, reframe, textPresets
//   READ prop panel, split, compactWidth, ripple, imageDuration, thumbnail, keymap, panels, topStart, topEnd
//   READ prop media, text, inspector, export, aspect, versions, file, topBar (parts), labels, motion, motions, class
//   STATE panel, split share, zoom, editor width, sheet open, ripple, export (open, size, fps, format, notify,
//   STATE   progress, running, result url, error), announcement
//   DERIVE narrow = width < compactWidth; selected clip; its kind; current aspect; tabs
//   REACT paused transport → studio playhead
//   COMPOSE VideoViewer, MediaTimeline, Splitter (vertical), Tabs, Drawer (bottom sheet), Dialog, Toolbar, TextInput,
//   COMPOSE   IconButton, Button, Segmented, Menu, Slider, NumberInput, Toggle, Textarea, ColorInput, Progress,
//   COMPOSE   Picture, Empty
//   ROLE region (root), list / listitem (media bin), note, alert
//   ARIA label, keyshortcuts, live (announcements), disabled (undo / redo), pressed
//   ON click tile → add at the playhead; DRAG tile (draggable + dragGhost) → drop on a timeline lane at a time
//   ON files (dropzone): media bin → bin; timeline → placed at the playhead (openInEditor)
//   ON key Space (play / pause), mod+z / mod+shift+z (undo / redo), mod+e (export), mod+s (save version): keymap
//   LOAD lazily (none: the editor's parts are its first screen)
//   MIRROR rtl (drop time along the inline direction; panel slide)
//   ANIMATE panel switch (slide / fade), toolbar feedback (pop), export done (pop): play(), replaceable, or off
//   RESPECT reduced-motion / motion off: still(props.motion)
//   TIMER delay: name / text / clip name commits (later)
//   OBSERVE size (root → narrow layout)
//   STORE none (the project file is downloaded, opened from a file)
//   TRANSLATE text (labels), FORMAT duration, time
//   EMIT ready, panelChange, aspectChange, export, change (every studio op)
//   CLEANUP drag bindings, dropzones, export job, result url, timers
import "./video-editor.css";
import { signal, computed, effect, untrack, onCleanup, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { live } from "../../../forms/util.ts";
import { later } from "../../../core/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { formatDuration } from "../../../ui/format.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { studio as makeStudio, transport as makeTransport, parseProject, type Studio, type Transport, type StudioOp } from "../../../studio/core.ts";
import { emptyProject, addTrack, clipById, newId, toFrame, type Clip, type Project, type MediaRef } from "../../../studio/model.ts";
import { exportVideo, exportPath, openInEditor, mediaKindOf, probeMedia, type EffectsFn, type VideoEncoderFactory, type StreamRecorder } from "../../../studio/render.ts";
import { VideoViewer, type ViewerApi, type VideoViewerProps } from "../video-viewer/index.ts";
import { MediaTimeline, keyMatches, type TimelineApi, type MediaTimelineProps } from "../media-timeline/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Splitter } from "../../layout/splitter/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { Tabs, type TabSpec } from "../../navigation/tabs/index.ts";
import { Drawer } from "../../overlays/drawer/index.ts";
import { Dialog } from "../../overlays/dialog/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { ColorInput } from "../../forms/color-input/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { redo as redoIcon } from "../../../icons/glyphs/redo.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { image as imageIcon } from "../../../icons/glyphs/image.ts";
import { heading } from "../../../icons/glyphs/heading.ts";
import { sliders } from "../../../icons/glyphs/sliders.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { upload } from "../../../icons/glyphs/upload.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { history } from "../../../icons/glyphs/history.ts";
import { files as filesIcon } from "../../../icons/glyphs/files.ts";
import { folder } from "../../../icons/glyphs/folder.ts";
import { save } from "../../../icons/glyphs/save.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { panelLeft } from "../../../icons/glyphs/panelLeft.ts";
import tr from "./tr.ts";

messages("tr", tr);

// ------------------------------------------------------------------ public types

/** The canvas shapes the aspect switch offers. @tr En-boy düğmesinin sunduğu tuval biçimleri. */
export type EditorAspect = "16:9" | "9:16" | "1:1";
const RATIO: Record<EditorAspect, number> = { "16:9": 16 / 9, "9:16": 9 / 16, "1:1": 1 };

/** A text preset of the Text panel: its label, text, length and look (a style, or one made for the project's size). @tr Metin panelinin bir hazır ayarı. */
export interface TextPreset {
  id: string;
  label: string;
  text: string;
  /** Length on the timeline, s (default 4). */
  duration?: number | undefined;
  style: Record<string, unknown> | ((project: Project) => Record<string, unknown>);
}
/** A picked library item that is not a file: a URL with what is known of it. @tr Dosya olmayan bir kitaplık ögesi. */
export interface LibraryItem { src: string; kind?: MediaRef["kind"] | undefined; name?: string | undefined; duration?: number | undefined; width?: number | undefined; height?: number | undefined; meta?: Record<string, unknown> | undefined }
/** A media library (media-library's `mediaLibrary()`): `pick` resolves with the chosen files or items. @tr Bir medya kitaplığı. */
export interface MediaLibraryLike { pick(opts?: { accept?: string | undefined; multiple?: boolean | undefined }): Promise<readonly (Blob | LibraryItem)[] | null | undefined> }
/** The effects a clip can take (march/vfx): their list and the frame runner (`vfxEffects()`). @tr Bir klibin alabileceği efektler (march/vfx): listeleri ve kare çalıştırıcı. */
export interface EffectsProvider { list(): readonly { id: string; label: string; kind?: string | undefined }[]; render?: EffectsFn | undefined }
/** An export format: id, label, MIME type and file extension. @tr Bir dışa aktarma biçimi. */
export interface ExportFormat { id: string; label: string; mimeType: string; ext: string }
/** An extra side panel: a tab with your content. @tr Ek bir yan panel. */
export interface EditorPanelSpec { id: string; label: MaybeFn<string>; icon?: unknown; content: (api: EditorApi) => unknown }
/** A named animation, replaced by your own (or false). @tr Adlı bir animasyon. */
export type EditorMotion = ((el: HTMLElement) => void) | false;
/** Keyboard actions of the editor (active while focus is inside it). @tr Düzenleyicinin klavye eylemleri. */
export const EDITOR_KEYS = { playPause: "Space", undo: "mod+z", redo: "mod+shift+z|mod+y", export: "mod+e", saveVersion: "mod+s" } as const;
export type EditorAction = keyof typeof EDITOR_KEYS;

/** What the editor hands to `onReady` and to its slots. @tr Düzenleyicinin `onReady`'ye ve yuvalara verdiği. */
export interface EditorApi {
  studio: Studio;
  transport: Transport;
  /** The timeline's api (null until it is ready). */
  readonly timeline: TimelineApi | null;
  /** The viewer's api (null until it is ready). */
  readonly viewer: ViewerApi | null;
  /** Open files: they join the bin and land at the end of the timeline. */
  open(files: readonly Blob[]): Promise<void>;
  /** Add a text clip of a preset at the playhead; returns its id. */
  addText(preset?: string): string | null;
  setAspect(aspect: EditorAspect): void;
  openExport(): void;
  panel(): string;
  setPanel(id: string): void;
  readonly root: HTMLElement | null;
}
/** A part you give: a node (text, element, list) or a function of the api that returns one. */
type Slot = Node | string | number | boolean | null | undefined | readonly unknown[] | ((api: EditorApi) => unknown);

export interface VideoEditorLabels {
  editor?: string; topBar?: string; name?: string; untitled?: string; undo?: string; redo?: string; aspect?: string;
  landscape?: string; portrait?: string; square?: string; export?: string; versions?: string; saveVersion?: string; noVersions?: string;
  project?: string; saveProject?: string; openProject?: string; badProject?: string; panels?: string; split?: string;
  media?: string; text?: string; inspector?: string; effects?: string; import?: string; fromLibrary?: string; emptyBin?: string; dropHint?: string;
  addToTimeline?: string; addText?: string; textContent?: string; fontSize?: string; textColor?: string; align?: string; alignStart?: string;
  alignCenter?: string; alignEnd?: string; placeText?: string; top?: string; middle?: string; bottom?: string; background?: string; backgroundColor?: string;
  noText?: string; noSelection?: string; noSelectionHint?: string; clipName?: string; speed?: string; ripple?: string; volume?: string;
  fadeIn?: string; fadeOut?: string; opacity?: string; scale?: string; x?: string; y?: string; rotate?: string; fit?: string;
  contain?: string; cover?: string; fill?: string; colorLabel?: string; remove?: string; addEffect?: string; noEffects?: string; effectOn?: string;
  removeEffect?: string; exportTitle?: string; resolution?: string; fps?: string; format?: string; notify?: string; startExport?: string;
  cancel?: string; close?: string; download?: string; exporting?: string; exportDone?: string; exportUnavailable?: string;
  /** A spoken announcement (live region) of what happened. */
  announce?: ((kind: Said, detail: string) => string) | undefined;
}
type Said = "added" | "imported" | "text" | "removed" | "aspect" | "undo" | "redo" | "version" | "restored" | "loaded" | "exported" | "failed";

export interface VideoEditorProps {
  /** The editing session (shared with your own panels); default one of `project`. @tr Düzenleme oturumu; varsayılan `project`'ten biri. */
  studio?: Studio | undefined;
  /** The project to start with (without `studio`); default an empty 1080p project with a text, a video and an audio track. @tr Başlangıç projesi; varsayılan boş bir 1080p proje. */
  project?: Project | undefined;
  /** The play clock (shared with your own parts); default its own. @tr Oynatma saati; varsayılan kendi saati. */
  transport?: Transport | undefined;
  /** Files opened on mount: they join the bin and land on the timeline. @tr Açılışta açılan dosyalar. */
  files?: readonly Blob[] | undefined;
  /** A media library (media-library's mediaLibrary()): adds a "From library" button. @tr Bir medya kitaplığı: "Kitaplıktan" düğmesi ekler. */
  library?: MediaLibraryLike | undefined;
  /** The effects (list + runner, e.g. `vfxEffects()`); absent or false: no Effects panel, effects are not drawn. @tr Efektler (liste + çalıştırıcı); yoksa Efektler paneli yok. */
  effects?: EffectsProvider | false | undefined;
  /** The Effects panel when `effects` are given (default true); false: they still draw, without the panel (an editor that applies its own looks). @tr `effects` verilince Efektler paneli (varsayılan true); false: efektler yine çizilir, panel olmadan. */
  effectsPanel?: boolean | undefined;
  /** Frame-by-frame encoder for export (WebCodecs + muxer). @tr Dışa aktarma için kare kare kodlayıcı. */
  encoder?: VideoEncoderFactory | undefined;
  /** Real-time recorder for export (march/capture/record). @tr Dışa aktarma için gerçek zamanlı kaydedici. */
  recorder?: StreamRecorder | undefined;
  /** The mixed sound of a range for export (the audio engine's renderOffline). @tr Dışa aktarmada bir aralığın karışık sesi. */
  audio?: ((project: Project, from: number, to: number) => Promise<AudioBuffer>) | undefined;
  /** Reframes a project for a new aspect (an AI hook); absent: only the canvas size changes. @tr Projeyi yeni bir en-boy oranına yeniden çerçeveler; yoksa yalnız tuval boyutu değişir. */
  reframe?: ((project: Project, aspect: EditorAspect) => Project) | undefined;
  /** Text presets of the Text panel (default Title, Lower third, Subtitle). @tr Metin panelinin hazır ayarları. */
  textPresets?: readonly TextPreset[] | undefined;
  /** Export formats (default WebM, MP4). @tr Dışa aktarma biçimleri. */
  formats?: readonly ExportFormat[] | undefined;
  /** The side panel shown first ("media", "text", "inspector", "effects" or an extra panel's id). @tr İlk gösterilen yan panel. */
  panel?: MaybeFn<string | undefined>;
  /** Called when the side panel changes. @tr Yan panel değişince çağrılır. */
  onPanelChange?: ((id: string) => void) | undefined;
  /** Share of the monitor in the monitor / timeline split, 0–1 (default 0.56). @tr Monitör / zaman çizelgesi bölmesinde monitörün payı. */
  split?: number | undefined;
  /** Below this width (px) the side panel becomes a bottom sheet and the timeline loses its headers (default 720). @tr Bu genişliğin altında yan panel alt sayfa olur. */
  compactWidth?: number | undefined;
  /** Speed changes ripple (later clips move) at first (default true). @tr Hız değişiklikleri başta kaydırır. */
  ripple?: boolean | undefined;
  /** Length of an image clip, s (default 5). @tr Bir görsel klibinin uzunluğu, sn. */
  imageDuration?: number | undefined;
  /** The thumbnail of a media item (default: images their own src, others meta.thumbnail). @tr Bir medya ögesinin küçük resmi. */
  thumbnail?: ((media: MediaRef) => string | null | undefined) | undefined;
  /** Own shortcuts, by action; false turns one off. @tr Eyleme göre kendi kısayollarınız; false kapatır. */
  keymap?: Partial<Record<EditorAction, string | false>> | undefined;
  /** Extra side panels. @tr Ek yan paneller. */
  panels?: readonly EditorPanelSpec[] | undefined;
  /** Top bar slot at the start (a node or `(api) => node`). @tr Üst çubuğun başındaki yuva. */
  topStart?: Slot;
  /** Top bar slot at the end (a node or `(api) => node`). @tr Üst çubuğun sonundaki yuva. */
  topEnd?: Slot;
  /** Props handed to the VideoViewer (overlay, guides, idle…). @tr VideoViewer'a verilen özellikler. */
  viewerProps?: Partial<VideoViewerProps> | undefined;
  /** Props handed to the MediaTimeline (renderClip, clipBadges, keymap…). @tr MediaTimeline'a verilen özellikler. */
  timelineProps?: Partial<MediaTimelineProps> | undefined;
  /** The Media panel (default true). @tr Medya paneli. */
  media?: boolean | undefined;
  /** The Text panel (default true). @tr Metin paneli. */
  text?: boolean | undefined;
  /** The Inspector panel (default true). @tr Denetçi paneli. */
  inspector?: boolean | undefined;
  /** The Export button and dialog (default true). @tr Dışa aktar düğmesi ve penceresi. */
  export?: boolean | undefined;
  /** The aspect switch (default true). @tr En-boy düğmesi. */
  aspect?: boolean | undefined;
  /** The versions menu (default true). @tr Sürümler menüsü. */
  versions?: boolean | undefined;
  /** The project file menu: save / open JSON, import media (default true). @tr Proje dosyası menüsü. */
  file?: boolean | undefined;
  /** The top bar (default true). @tr Üst çubuk. */
  topBar?: boolean | undefined;
  /** Called once with the api. @tr Api ile bir kez çağrılır. */
  onReady?: ((api: EditorApi) => void) | undefined;
  /** Called when the aspect changes. @tr En-boy değişince çağrılır. */
  onAspectChange?: ((aspect: EditorAspect) => void) | undefined;
  /** Called with the exported file. @tr Dışa aktarılan dosyayla çağrılır. */
  onExport?: ((file: Blob) => void) | undefined;
  /** Called with every edit operation (co-editing). @tr Her düzenleme işlemiyle çağrılır. */
  onChange?: ((op: StudioOp) => void) | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: VideoEditorLabels | undefined;
  /** false / "none": no motion here or in the parts (reduced motion too). @tr false / "none": hareket yok. */
  motion?: MaybeFn<unknown>;
  /** Named motions: panel switch `(panel, dir)`, toolbar feedback and export done `(el)`; each replaceable or false. @tr Adlı hareketler; her biri değiştirilebilir ya da false. */
  motions?: { panel?: ((panel: HTMLElement, dir: 1 | -1) => void) | false | undefined; feedback?: EditorMotion | undefined; done?: EditorMotion | undefined } | undefined;
  /** Extra CSS classes. @tr Ek CSS sınıfları. */
  class?: ClassProp;
}

// ------------------------------------------------------------------ pure helpers

/** The canvas size of an aspect, keeping the project's short side (16:9 of 1080p: 1920 × 1080). @tr Bir en-boy oranının tuval boyutu. */
export function aspectSize(p: Pick<Project, "width" | "height">, a: EditorAspect): { width: number; height: number } {
  const short = Math.min(p.width, p.height) || 1080, r = RATIO[a], even = (x: number): number => Math.round(x / 2) * 2;
  return r >= 1 ? { width: even(short * r), height: even(short) } : { width: even(short), height: even(short / r) };
}
/** The aspect a project has, when it is one of the switch's. @tr Projenin en-boy oranı (düğmedekilerden biriyse). */
export function aspectOf(p: Pick<Project, "width" | "height">): EditorAspect | null {
  const r = p.width / p.height;
  for (const k of Object.keys(RATIO) as EditorAspect[]) if (Math.abs(RATIO[k] - r) < 0.01) return k;
  return null;
}
/** The default text presets: a title, a lower third and a subtitle, sized for the project. @tr Varsayılan metin hazır ayarları. */
export const TEXT_PRESETS = (): TextPreset[] => [
  { id: "title", label: t`Title`, text: t`Your title`, style: (p) => ({ size: Math.round(p.height * 0.1), weight: 800, color: "#ffffff", anchor: "center", align: "center", shadow: true }) },
  { id: "lowerThird", label: t`Lower third`, text: t`Name Surname`, style: (p) => ({ size: Math.round(p.height * 0.045), weight: 700, color: "#ffffff", anchor: "bottom", align: "start", maxWidth: 0.5, x: -Math.round(p.width * 0.22), y: -Math.round(p.height * 0.04), background: "#ff5a1f", radius: Math.round(p.height * 0.012) }) },
  { id: "subtitle", label: t`Subtitle`, text: t`Subtitle text`, style: (p) => ({ size: Math.round(p.height * 0.045), weight: 600, color: "#ffffff", anchor: "bottom", align: "center", background: "#000000", radius: Math.round(p.height * 0.008) }) },
];
const FORMATS: readonly ExportFormat[] = [{ id: "webm", label: "WebM", mimeType: "video/webm", ext: "webm" }, { id: "mp4", label: "MP4", mimeType: "video/mp4", ext: "mp4" }];
const ACCEPT = "video/*,audio/*,image/*";
const CATS = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"];
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const typing = (el: EventTarget | null): boolean => !!(el as Element | null)?.closest?.("input, textarea, select, [contenteditable]");
const slug = (s: string): string => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "video";
/** Save a Blob as a file through a temporary link. */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: filename }) as HTMLAnchorElement;
  try { a.click(); } finally { later(() => URL.revokeObjectURL(url), 0); }
}
const mediaIdOf = (c: Clip): string | undefined => { const s = c.source as { media?: unknown } | undefined; return typeof s?.media === "string" ? s.media : undefined; };

/** `<VideoEditor files={picked} encoder={encoder} effects={{ list, render }} library={mediaLibrary()} />` */
export function VideoEditor(props: VideoEditorProps): Element {
  const L = (): VideoEditorLabels => props.labels ?? {};
  const starter = (): Project => {
    let p = emptyProject({ name: L().untitled ?? t`Untitled video` });
    p = addTrack(p, { kind: "text", name: t`Text` });
    p = addTrack(p, { kind: "video", name: t`Video` });
    return addTrack(p, { kind: "audio", name: t`Audio` });
  };
  const s = props.studio ?? makeStudio(props.project ?? starter());
  const tp = props.transport ?? makeTransport({ duration: () => s.duration(), time: untrack(s.playhead) });
  const fxp = (): EffectsProvider | null => (props.effects ? props.effects : null);
  if (props.onChange) onCleanup(s.onOp(props.onChange));
  const id = uid("m-ve");
  let root: HTMLElement | null = null, timelineApi: TimelineApi | null = null, viewerApi: ViewerApi | null = null;

  // paused, the transport and the studio's playhead follow each other (adds land at the playhead; a playhead set from
  // outside moves the picture)
  effect(() => { const ph = s.playhead(); untrack(() => { if (!tp.playing() && Math.abs(ph - tp.time()) > 1e-6) tp.seek(ph); }); });
  effect(() => { if (!tp.playing()) { const x = tp.time(); untrack(() => { if (Math.abs(s.playhead() - x) > 1e-6) s.setPlayhead(x); }); } });

  // ------------------------------------------------------------------ announcements and motion
  const said = signal("");
  const say = (kind: Said, detail = ""): void => {
    const text = L().announce?.(kind, detail) ?? ({
      added: t`Added ${detail}`, imported: t`Imported ${detail}`, text: t`Added text ${detail}`, removed: t`Removed ${detail}`, aspect: t`Canvas ${detail}`,
      undo: t`Undone`, redo: t`Redone`, version: t`Saved ${detail}`, restored: t`Restored ${detail}`, loaded: t`Opened ${detail}`,
      exported: t`Export finished`, failed: t`Export failed: ${detail}`,
    } as Record<Said, string>)[kind];
    said.set(""); queueMicrotask(() => said.set(text));
  };
  const rtl = (): boolean => !!root && isRtl(root);
  const DEFAULT_FX: Record<"feedback" | "done", (el: HTMLElement) => void> = {
    feedback: (el) => { play(el, [{ transform: "scale(.86)" }, { transform: "none" }], { duration: 260, easing: "back" }); },
    done: (el) => { play(el, [{ opacity: 0.4, transform: "scale(.92)" }, { opacity: 1, transform: "scale(1.04)", offset: 0.6 }, { opacity: 1, transform: "none" }], { duration: 440, easing: "out" }); },
  };
  const fx = (name: "feedback" | "done", el: Element | null | undefined): void => {
    if (!el || still(props.motion)) return;
    const m = props.motions?.[name];
    if (m === false) return;
    (m ?? DEFAULT_FX[name])(el as HTMLElement);
  };
  const panelMotion = (): "none" | ((panel: HTMLElement, dir: 1 | -1) => void) => {
    const m = props.motions?.panel;
    if (still(props.motion) || m === false) return "none";
    return m ?? ((panel, dir) => { play(panel, [{ opacity: 0, transform: `translateX(${dir * (rtl() ? -16 : 16)}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "out" }); });
  };

  // ------------------------------------------------------------------ commits with a pause (typing)
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  onCleanup(() => { for (const x of timers.values()) clearTimeout(x); });
  const soon = (key: string, fn: () => void, ms = 450): void => { clearTimeout(timers.get(key)); timers.set(key, later(() => { timers.delete(key); fn(); }, ms)); };

  // ------------------------------------------------------------------ media
  const thumbOf = (m: MediaRef): string | null => props.thumbnail?.(m) ?? (m.kind === "image" ? m.src : typeof m.meta?.["thumbnail"] === "string" ? (m.meta["thumbnail"] as string) : null);
  const kindIcon = (k: string): typeof film => (k === "audio" ? music : k === "image" ? imageIcon : film);
  const placeMedia = (m: MediaRef, at: number, trackId?: string, mode: "insert" | "overwrite" = "insert"): string => {
    const want = m.kind === "audio" ? "audio" : "video", cid = newId();
    s.group("add media", () => {
      const p = untrack(s.project);
      let track = p.tracks.find((x) => x.id === trackId && x.kind === want && !x.locked) ?? p.tracks.find((x) => x.kind === want);
      if (!track) { s.do("addTrack", { kind: want }); track = untrack(s.project).tracks.at(-1)!; }
      const len = m.duration ?? (m.kind === "image" ? props.imageDuration ?? 5 : 5);
      s.do("addClip", { id: cid, track: track.id, start: toFrame(p, Math.max(0, at)), in: 0, out: len, sourceDuration: m.kind === "image" ? undefined : m.duration, source: { media: m.id }, name: m.name }, mode);
    });
    s.select(cid);
    say("added", m.name ?? "");
    return cid;
  };
  const addFile = async (f: Blob): Promise<void> => {
    const name = (f as File).name as string | undefined, kind = mediaKindOf(f.type || "", name ?? ""), src = URL.createObjectURL(f);
    const meta = await probeMedia(src, kind);
    s.do("addMedia", { src, kind, name, duration: meta.duration, width: meta.width, height: meta.height });
  };
  const importAll = async (list: readonly (Blob | LibraryItem)[], place: boolean): Promise<void> => {
    for (const f of list) {
      if (typeof Blob === "function" && f instanceof Blob) { if (place) await openInEditor(f, { studio: s, at: "end" }); else await addFile(f); }
      else { const it = f as LibraryItem; s.do("addMedia", { src: it.src, kind: it.kind ?? mediaKindOf("", it.src), name: it.name, duration: it.duration, width: it.width, height: it.height, meta: it.meta }); }
    }
    if (list.length) say("imported", list.length === 1 ? (((list[0] as File).name ?? (list[0] as LibraryItem).name) || "") : t`${list.length} files`);
  };
  const fileInput = h("input", {
    type: "file", class: "m-ve-file", accept: ACCEPT, multiple: true, hidden: true, tabindex: "-1", "aria-hidden": "true",
    onChange: (e: Event) => { const el = e.target as HTMLInputElement; const list = Array.from(el.files ?? []); el.value = ""; void importAll(list, false); },
  }) as HTMLInputElement;
  const jsonInput = h("input", {
    type: "file", class: "m-ve-file", accept: ".json,application/json", hidden: true, tabindex: "-1", "aria-hidden": "true",
    onChange: (e: Event) => {
      const el = e.target as HTMLInputElement, f = el.files?.[0];
      el.value = "";
      if (f) void f.text().then((text) => { const p = parseProject(text); s.do("set", p); say("loaded", p.name ?? f.name); }).catch(() => said.set(L().badProject ?? t`That file is not a project.`));
    },
  }) as HTMLInputElement;
  const pickLibrary = async (): Promise<void> => {
    const got = await props.library?.pick({ accept: ACCEPT, multiple: true }).catch(() => null);
    if (got?.length) await importAll(got, false);
  };

  // drop a bin item on a timeline lane: the lane under the pointer and the time along the inline direction
  const dropAt = (m: MediaRef, x: number, y: number): boolean => {
    const a = timelineApi, tl = a?.root;
    if (!a || !tl) return false;
    const r = tl.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    const track = a.trackAt(y);
    if (!track) return false;
    placeMedia(m, a.timeAt(x), track.id, "overwrite");
    return true;
  };
  const tile = (item: Accessor<MediaRef>): Element => {
    const m = (): MediaRef => item();
    const thumb = (): string | null => thumbOf(m());
    let dragged = false, ghost: DragGhost | null = null;
    const btn = h("button", {
      type: "button", class: "m-ve-tile", "data-kind": () => m().kind,
      "aria-label": () => `${m().name ?? m().kind}${m().duration ? `, ${formatDuration(m().duration! * 1000)}` : ""}. ${L().addToTimeline ?? t`Add to the timeline`}`,
      onClick: () => { if (dragged) { dragged = false; return; } placeMedia(untrack(m), untrack(s.playhead)); },
    },
    h("span", { class: "m-ve-tile-pic" }, () => { const th = thumb(); return th ? h(Picture, { src: th, alt: "", fit: "cover", fallback: glyph(kindIcon(m().kind)) }) : glyph(kindIcon(m().kind)); }),
    h("span", { class: "m-ve-tile-kind", "aria-hidden": "true" }, () => glyph(kindIcon(m().kind))),
    () => (m().duration ? h("span", { class: "m-ve-tile-dur", "aria-hidden": "true" }, formatDuration(m().duration! * 1000)) : null),
    h("span", { class: "m-ve-tile-name", "aria-hidden": "true" }, () => m().name ?? m().kind)) as HTMLElement;
    onCleanup(draggable(btn, {
      onStart: (p) => {
        dragged = true;
        const r = btn.getBoundingClientRect();
        ghost = dragGhost(btn.cloneNode(true) as HTMLElement, { motion: props.motion, offset: { x: -(p.clientX - r.left), y: -(p.clientY - r.top) } });
        ghost.el.classList.add("m-ve-ghost");
        root?.classList.add("is-dragging-media");
      },
      onMove: (p) => ghost?.move(p.clientX, p.clientY),
      onEnd: (p, cancelled) => {
        root?.classList.remove("is-dragging-media");
        const g = ghost; ghost = null;
        const ok = !cancelled && dropAt(untrack(m), p.clientX, p.clientY);
        if (g) { if (ok || still(props.motion)) g.close(); else void g.leave([{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }]); }
        later(() => { dragged = false; }, 0);
      },
    }));
    return h("div", { role: "listitem", class: "m-ve-tile-item" }, btn);
  };
  const binOver = signal(false);
  const mediaPanel = (): Element => {
    const zone = h("div", { class: () => cx("m-ve-panel m-ve-media", binOver() && "is-over") },
      h("div", { class: "m-ve-row" },
        h(Button, { class: "m-ve-import", size: "sm", variant: "secondary", icon: upload, onClick: () => fileInput.click() }, () => L().import ?? t`Import`),
        props.library ? h(Button, { class: "m-ve-library", size: "sm", variant: "ghost", icon: folder, onClick: () => void pickLibrary() }, () => L().fromLibrary ?? t`From library`) : null),
      () => ((s.project().media?.length ?? 0) > 0 ? null : untrack(() => h(Empty, { size: "sm", icon: glyph(film), title: L().emptyBin ?? t`No media yet` }, L().dropHint ?? t`Drop video, sound or pictures here, or import them.`))),
      h("div", { class: "m-ve-bin", role: "list", "aria-label": () => L().media ?? t`Media` }, h(For, { each: () => s.project().media ?? [], key: "id", children: tile }))) as HTMLElement;
    onCleanup(dropzone(zone, { accept: ACCEPT, onFiles: (f) => void importAll(f, false), onOver: (v) => binOver.set(v) }));
    return zone;
  };

  // ------------------------------------------------------------------ selection and clip edits
  const selected = computed(() => { const p = s.project(); return s.selection().find((x) => p.clips.some((c) => c.id === x)) ?? null; });
  const kindOf = (c: Clip | undefined): "audio" | "text" | "visual" | null => {
    if (!c) return null;
    const k = s.project().tracks.find((x) => x.id === c.track)?.kind;
    return k === "audio" ? "audio" : k === "text" || (c.text != null && !c.src && !c.source) ? "text" : "visual";
  };
  const selectedText = computed(() => { const sid = selected(); return sid && kindOf(clipById(s.project(), sid)) === "text" ? sid : null; });
  const upd = (cid: string, patch: Partial<Clip>): void => { s.do("updateClip", cid, patch); };
  const restyle = (cid: string, patch: Record<string, unknown>): void => { const c = clipById(untrack(s.project), cid); if (c) upd(cid, { style: { ...(c.style ?? {}), ...patch } }); };
  const ripple = signal(props.ripple ?? true);

  const field = (cls: string, label: () => string, control: unknown): Element =>
    h("div", { class: cx("m-ve-field", cls) }, h("span", { class: "m-ve-field-label", "aria-hidden": "true" }, label), control);
  const slider = (cls: string, label: () => string, o: { get: () => number; set: (v: number) => void; min: number; max: number; step: number; format: (v: number) => string }): Element =>
    field(cls, label, h(Slider, { min: o.min, max: o.max, step: o.step, value: live(o.get), onCommit: o.set, format: o.format, valueText: o.format, "aria-label": live(label) }));
  const pct = (v: number): string => `${Math.round(v * 100)}%`;
  const secs = (v: number): string => `${Math.round(v * 10) / 10} s`;

  const clipInspector = (cid: string): Element => {
    const c = (): Clip | undefined => clipById(s.project(), cid);
    const kind = computed(() => kindOf(c()));
    const st = (): Record<string, unknown> => c()?.style ?? {};
    return h("div", { class: "m-ve-panel m-ve-inspector" },
      field("m-ve-f-name", () => L().clipName ?? t`Name`, h(TextInput, { value: live(() => c()?.name ?? ""), "aria-label": live(() => L().clipName ?? t`Name`), onChange: (v: string) => soon(`name:${cid}`, () => upd(cid, { name: v })) })),
      () => (kind() === "text" ? null : untrack(() => h("div", { class: "m-ve-group" },
        slider("m-ve-f-speed", () => L().speed ?? t`Speed`, { get: () => c()?.speed ?? 1, set: (v) => { s.do("setSpeed", cid, v, { ripple: untrack(ripple) }); }, min: 0.25, max: 4, step: 0.05, format: (v) => `${Math.round(v * 100) / 100}×` }),
        h(Toggle, { class: "m-ve-f-ripple", value: live(() => ripple()), onChange: (v: boolean | null) => ripple.set(!!v), label: live(() => L().ripple ?? t`Move later clips`) }),
        slider("m-ve-f-gain", () => L().volume ?? t`Volume`, { get: () => c()?.gain ?? 1, set: (v) => upd(cid, { gain: v }), min: 0, max: 2, step: 0.01, format: pct })))),
      h("div", { class: "m-ve-group m-ve-pair" },
        slider("m-ve-f-fadein", () => L().fadeIn ?? t`Fade in`, { get: () => c()?.fadeIn?.length ?? 0, set: (v) => upd(cid, { fadeIn: v > 0 ? { length: v, curve: c()?.fadeIn?.curve } : undefined }), min: 0, max: 5, step: 0.1, format: secs }),
        slider("m-ve-f-fadeout", () => L().fadeOut ?? t`Fade out`, { get: () => c()?.fadeOut?.length ?? 0, set: (v) => upd(cid, { fadeOut: v > 0 ? { length: v, curve: c()?.fadeOut?.curve } : undefined }), min: 0, max: 5, step: 0.1, format: secs })),
      () => (kind() === "audio" ? null : untrack(() => h("div", { class: "m-ve-group" },
        slider("m-ve-f-opacity", () => L().opacity ?? t`Opacity`, { get: () => num(st()["opacity"], 1), set: (v) => restyle(cid, { opacity: v }), min: 0, max: 1, step: 0.01, format: pct }),
        slider("m-ve-f-scale", () => L().scale ?? t`Scale`, { get: () => num(st()["scale"], 1), set: (v) => restyle(cid, { scale: v }), min: 0.1, max: 4, step: 0.01, format: pct }),
        h("div", { class: "m-ve-pair" },
          field("m-ve-f-x", () => L().x ?? t`X`, h(NumberInput, { value: live(() => num(st()["x"], 0)), step: 10, suffix: "px", "aria-label": live(() => L().x ?? t`Horizontal offset`), onChange: (v: number | null) => restyle(cid, { x: v ?? 0 }) })),
          field("m-ve-f-y", () => L().y ?? t`Y`, h(NumberInput, { value: live(() => num(st()["y"], 0)), step: 10, suffix: "px", "aria-label": live(() => L().y ?? t`Vertical offset`), onChange: (v: number | null) => restyle(cid, { y: v ?? 0 }) }))),
        slider("m-ve-f-rotate", () => L().rotate ?? t`Rotate`, { get: () => num(st()["rotate"], 0), set: (v) => restyle(cid, { rotate: v }), min: -180, max: 180, step: 1, format: (v) => `${Math.round(v)}°` }),
        () => (kind() === "visual" ? untrack(() => field("m-ve-f-fit", () => L().fit ?? t`Fit`, h(Segmented<string>, {
          size: "sm" as const, "aria-label": L().fit ?? t`Fit`, value: live(() => (st()["fit"] as string | undefined) ?? "contain"), onChange: (v: string | null) => { if (v) restyle(cid, { fit: v }); },
          options: [{ value: "contain", label: L().contain ?? t`Fit` }, { value: "cover", label: L().cover ?? t`Fill` }, { value: "fill", label: L().fill ?? t`Stretch` }],
        }))) : null)))),
      field("m-ve-f-color", () => L().colorLabel ?? t`Colour label`, h(Segmented<string>, {
        size: "sm" as const, class: "m-ve-colors", "aria-label": L().colorLabel ?? t`Colour label`, value: live(() => c()?.color ?? null), onChange: (v: string | null) => upd(cid, { color: v ?? undefined }),
        options: CATS.map((k, i) => ({ value: k, label: "", title: t`Colour ${i + 1}`, icon: h("span", { class: "m-ve-dot", "data-m-color": k }) })),
      })),
      h(Button, { class: "m-ve-remove", size: "sm", variant: "danger", icon: trash, onClick: () => { const n = c()?.name ?? ""; s.do("remove", [cid], { ripple: false }); say("removed", n); } }, () => L().remove ?? t`Delete clip`));
  };
  const noSelection = (): unknown => h(Empty, { size: "sm", icon: glyph(sliders), title: L().noSelection ?? t`Select a clip` }, L().noSelectionHint ?? t`Pick a clip on the timeline to adjust it.`);
  const inspectorPanel = (): unknown => () => { const sid = selected(); return sid ? untrack(() => clipInspector(sid)) : untrack(noSelection); };

  // ------------------------------------------------------------------ text
  const presets = (): readonly TextPreset[] => props.textPresets ?? TEXT_PRESETS();
  const addText = (pid?: string): string | null => {
    const list = presets(), pr = list.find((x) => x.id === pid) ?? list[0];
    if (!pr) return null;
    const cid = newId(), p = untrack(s.project);
    s.group("add text", () => {
      let track = p.tracks.find((x) => x.kind === "text" && !x.locked);
      if (!track) { s.do("addTrack", { kind: "text" }, 0); track = untrack(s.project).tracks[0]!; }
      s.do("addClip", { id: cid, track: track.id, start: toFrame(p, untrack(s.playhead)), in: 0, out: pr.duration ?? 4, text: pr.text, name: pr.label, style: typeof pr.style === "function" ? pr.style(p) : { ...pr.style } }, "overwrite");
    });
    s.select(cid);
    say("text", pr.label);
    return cid;
  };
  const textEditor = (cid: string): Element => {
    const c = (): Clip | undefined => clipById(s.project(), cid);
    const st = (): Record<string, unknown> => c()?.style ?? {};
    const H = (): number => s.project().height;
    const hex = (v: unknown, d: string): string => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
    return h("div", { class: "m-ve-text-edit" },
      field("m-ve-f-text", () => L().textContent ?? t`Text`, h(Textarea, { rows: 2, value: live(() => c()?.text ?? ""), "aria-label": live(() => L().textContent ?? t`Text`), onChange: (v: string) => soon(`text:${cid}`, () => upd(cid, { text: v })) })),
      slider("m-ve-f-size", () => L().fontSize ?? t`Size`, { get: () => num(st()["size"], Math.round(H() * 0.06)), set: (v) => restyle(cid, { size: v }), min: Math.round(untrack(H) * 0.02), max: Math.round(untrack(H) * 0.2), step: 1, format: (v) => `${Math.round(v)} px` }),
      h("div", { class: "m-ve-pair" },
        field("m-ve-f-tcolor", () => L().textColor ?? t`Colour`, h(ColorInput, { value: live(() => hex(st()["color"], "#ffffff")), "aria-label": live(() => L().textColor ?? t`Text colour`), onChange: (v: string) => { if (/^#[0-9a-f]{6}$/i.test(v)) restyle(cid, { color: v }); } })),
        field("m-ve-f-bg", () => L().background ?? t`Box`, h("div", { class: "m-ve-row" },
          h(Toggle, { value: live(() => typeof st()["background"] === "string"), "aria-label": live(() => L().background ?? t`Background box`), onChange: (v: boolean | null) => restyle(cid, { background: v ? "#000000" : undefined }) }),
          () => (typeof st()["background"] === "string" ? untrack(() => h(ColorInput, { text: false, value: live(() => hex(st()["background"], "#000000")), swatchLabel: L().backgroundColor ?? t`Box colour`, onChange: (v: string) => { if (/^#[0-9a-f]{6}$/i.test(v)) restyle(cid, { background: v }); } })) : null)))),
      field("m-ve-f-align", () => L().align ?? t`Align`, h(Segmented<string>, {
        size: "sm" as const, "aria-label": L().align ?? t`Align`, value: live(() => { const a = st()["align"]; return a === "left" ? "start" : a === "right" ? "end" : (a as string | undefined) ?? "center"; }), onChange: (v: string | null) => { if (v) restyle(cid, { align: v }); },
        options: [{ value: "start", label: L().alignStart ?? t`Start` }, { value: "center", label: L().alignCenter ?? t`Centre` }, { value: "end", label: L().alignEnd ?? t`End` }],
      })),
      field("m-ve-f-anchor", () => L().placeText ?? t`Place`, h(Segmented<string>, {
        size: "sm" as const, "aria-label": L().placeText ?? t`Place`, value: live(() => (st()["anchor"] as string | undefined) ?? "center"), onChange: (v: string | null) => { if (v) restyle(cid, { anchor: v }); },
        options: [{ value: "top", label: L().top ?? t`Top` }, { value: "center", label: L().middle ?? t`Middle` }, { value: "bottom", label: L().bottom ?? t`Bottom` }],
      })));
  };
  const textPanel = (): Element => h("div", { class: "m-ve-panel m-ve-text" },
    h("div", { class: "m-ve-presets", role: "group", "aria-label": () => L().addText ?? t`Add text` },
      presets().map((pr) => h(Button, { class: cx("m-ve-preset", `is-${pr.id}`), variant: "secondary", onClick: () => addText(pr.id) },
        h("span", { class: "m-ve-preset-sample", "aria-hidden": "true" }, "Aa"), h("span", { class: "m-ve-preset-name" }, pr.label)))),
    () => { const sid = selectedText(); return sid ? untrack(() => textEditor(sid)) : untrack(() => h("p", { class: "m-ve-hint" }, L().noText ?? t`Add a preset, or select a text clip to edit it.`)); });

  // ------------------------------------------------------------------ effects (march/vfx through the provider)
  const effectsPanel = (): unknown => () => {
    const sid = selected(), fxs = fxp();
    if (!sid || !fxs) return untrack(noSelection);
    return untrack(() => {
      const c = (): Clip | undefined => clipById(s.project(), sid);
      const labelOf = (eid: string): string => fxs.list().find((x) => x.id === eid)?.label ?? eid;
      const setFx = (list: Clip["effects"]): void => upd(sid, { effects: list });
      return h("div", { class: "m-ve-panel m-ve-effects" },
        h(Menu, { class: "m-ve-add-fx", size: "sm", variant: "secondary", icon: plus, label: () => L().addEffect ?? t`Add effect`,
          items: () => fxs.list().map((e): MenuItem => ({ label: e.label, onSelect: () => setFx([...(c()?.effects ?? []), { id: e.id }]) })) }),
        () => {
          const list = c()?.effects ?? [];
          if (!list.length) return h("p", { class: "m-ve-hint" }, L().noEffects ?? t`No effects on this clip yet.`);
          return h("ul", { class: "m-ve-fx-list", "aria-label": L().effects ?? t`Effects` }, list.map((e, i) => h("li", { class: cx("m-ve-fx", e.bypass && "is-off") },
            h("span", { class: "m-ve-fx-name" }, labelOf(e.id)),
            h(Toggle, { value: !e.bypass, "aria-label": `${L().effectOn ?? t`On`}: ${labelOf(e.id)}`, onChange: (v: boolean | null) => setFx(list.map((x, j) => (j === i ? { ...x, bypass: !v || undefined } : x))) }),
            h(IconButton, { class: "m-ve-fx-remove", size: "sm", icon: glyph(xIcon), label: `${L().removeEffect ?? t`Remove`}: ${labelOf(e.id)}`, onClick: () => setFx(list.filter((_, j) => j !== i)) }))));
        });
    });
  };

  // ------------------------------------------------------------------ panels (side, or a bottom sheet when narrow)
  const width = signal(0);
  const narrow = computed(() => width() > 0 && width() < (props.compactWidth ?? 720));
  const sheet = signal(false);
  const tabs = computed((): TabSpec[] => {
    const list: TabSpec[] = [];
    if (props.media !== false) list.push({ id: "media", label: L().media ?? t`Media`, icon: film, content: mediaPanel });
    if (props.text !== false) list.push({ id: "text", label: L().text ?? t`Text`, icon: heading, content: textPanel });
    if (props.inspector !== false) list.push({ id: "inspector", label: L().inspector ?? t`Inspector`, icon: sliders, content: inspectorPanel });
    if (fxp() && props.effectsPanel !== false) list.push({ id: "effects", label: L().effects ?? t`Effects`, icon: sparkles, content: effectsPanel });
    for (const x of props.panels ?? []) list.push({ id: x.id, label: x.label, icon: x.icon as TabSpec["icon"], content: () => x.content(api) });
    return list;
  });
  const panel = signal<string>(untrack(() => val(props.panel)) ?? untrack(tabs)[0]?.id ?? "media");
  effect(() => { const v = val(props.panel); if (v) untrack(() => panel.set(v)); });
  const setPanel = (pid: string): void => { if (pid === untrack(panel)) return; panel.set(pid); props.onPanelChange?.(pid); };
  const panelTabs = (): unknown => h(Tabs, {
    class: "m-ve-tabs", variant: "pill", label: L().panels ?? t`Panels`, tabs: () => tabs(), value: live(() => panel()), onChange: setPanel, motion: panelMotion(),
  });

  // ------------------------------------------------------------------ aspect, undo / redo, versions, project file
  const curAspect = computed(() => aspectOf(s.project()));
  let aspectEl: HTMLElement | null = null, undoEl: Element | null = null, redoEl: Element | null = null;
  const setAspect = (a: EditorAspect): void => {
    const p = untrack(s.project), size = aspectSize(p, a);
    if (size.width === p.width && size.height === p.height) return;
    if (props.reframe) s.do("set", { ...props.reframe(p, a), ...size }); else s.do("patch", size);
    say("aspect", a);
    fx("feedback", aspectEl);
    props.onAspectChange?.(a);
  };
  const undo = (): void => { fx("feedback", undoEl); void s.undo().then((ok) => { if (ok) say("undo"); }); };
  const redo = (): void => { fx("feedback", redoEl); void s.redo().then((ok) => { if (ok) say("redo"); }); };
  const saveVersion = (): void => { const v = s.saveVersion(); say("version", v.name); };
  const fmtTime = (at: number): string => { try { return new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(at); } catch { return ""; } };
  const versionItems = (): MenuItem[] => {
    const vs = s.versions();
    return [
      { label: L().saveVersion ?? t`Save version`, icon: save, onSelect: saveVersion, shortcut: "Ctrl+S" },
      "-",
      ...(vs.length ? vs.slice().reverse().map((v): MenuItem => ({ label: v.name, sub: fmtTime(v.at), onSelect: () => { s.restore(v.id); say("restored", v.name); } }))
        : [{ label: L().noVersions ?? t`No versions yet`, disabled: true }]),
    ];
  };
  const projectName = (): string => s.project().name ?? L().untitled ?? t`Untitled video`;
  const fileItems = (): MenuItem[] => [
    { label: L().saveProject ?? t`Save project file`, icon: download, onSelect: () => saveBlob(new Blob([s.toJSON(2)], { type: "application/json" }), `${slug(untrack(projectName))}.json`) },
    { label: L().openProject ?? t`Open project file…`, icon: folder, onSelect: () => jsonInput.click() },
    { label: L().import ?? t`Import media…`, icon: upload, onSelect: () => fileInput.click() },
  ];

  // ------------------------------------------------------------------ export
  const formats = (): readonly ExportFormat[] => props.formats ?? FORMATS;
  const ex = {
    open: signal(false), res: signal(1080), fps: signal(untrack(s.project).fps || 30), format: signal(untrack(formats)[0]?.id ?? "webm"), notify: signal(false),
    progress: signal<number | null>(null), running: signal(false), url: signal<string | null>(null), error: signal<string | null>(null), can: signal(true),
  };
  let job: AbortController | null = null, doneEl: HTMLElement | null = null, exportBtn: Element | null = null;
  onCleanup(() => { job?.abort(); const u = ex.url.peek(); if (u) URL.revokeObjectURL(u); });
  const outSize = (): { width: number; height: number } => {
    const p = s.project(), k = ex.res() / Math.min(p.width, p.height), even = (x: number): number => Math.round(x / 2) * 2;
    return { width: even(p.width * k), height: even(p.height * k) };
  };
  const fmt = (): ExportFormat => formats().find((x) => x.id === ex.format()) ?? formats()[0] ?? FORMATS[0]!;
  const openExport = (): void => {
    if (props.export === false) return;
    ex.can.set(exportPath({ encoder: props.encoder, recorder: props.recorder }) != null);
    ex.open.set(true);
    fx("feedback", exportBtn);
  };
  const startExport = async (): Promise<void> => {
    if (ex.running.peek() || !ex.can.peek()) return;
    const old = ex.url.peek();
    if (old) URL.revokeObjectURL(old);
    ex.url.set(null); ex.error.set(null); ex.progress.set(0); ex.running.set(true);
    const ctl = new AbortController();
    job = ctl;
    const size = untrack(outSize), f = untrack(fmt);
    try {
      const blob = await exportVideo(untrack(s.project), {
        ...size, fps: ex.fps.peek(), mimeType: f.mimeType, encoder: props.encoder, recorder: props.recorder, audio: props.audio, effects: fxp()?.render,
        notify: ex.notify.peek() ? { title: L().exportDone ?? t`Export finished` } : undefined, signal: ctl.signal, onProgress: (x) => ex.progress.set(x),
      });
      ex.progress.set(1);
      ex.url.set(URL.createObjectURL(blob));
      say("exported");
      fx("done", doneEl);
      props.onExport?.(blob);
    } catch (e) {
      const err = e as Error;
      if (err?.name === "AbortError") ex.progress.set(null);
      else { ex.error.set(err?.message ?? String(e)); say("failed", err?.message ?? ""); }
    } finally { if (job === ctl) job = null; ex.running.set(false); }
  };
  const percent = computed(() => Math.round((ex.progress() ?? 0) * 100));
  const hasProgress = computed(() => ex.progress() != null);
  const background = computed(() => ex.running() && !ex.open());
  const seg = <T>(cls: string, label: () => string, value: () => T, set: (v: T) => void, options: { value: T; label: string }[]): Element =>
    field(cls, label, h(Segmented<T>, { size: "sm" as const, "aria-label": untrack(label), value: live(value), onChange: (v: T | null) => { if (v != null) set(v); }, disabled: live(() => ex.running()), options }));
  const exportBody = (): Element => h("div", { class: "m-ve-export" },
    seg("m-ve-x-res", () => L().resolution ?? t`Resolution`, () => ex.res(), (v) => ex.res.set(v), [{ value: 720, label: "720p" }, { value: 1080, label: "1080p" }, { value: 2160, label: "4K" }]),
    seg("m-ve-x-fps", () => L().fps ?? t`Frame rate`, () => ex.fps(), (v) => ex.fps.set(v), [24, 25, 30, 60].map((v) => ({ value: v, label: String(v) }))),
    seg("m-ve-x-format", () => L().format ?? t`Format`, () => ex.format(), (v) => ex.format.set(v), formats().map((x) => ({ value: x.id, label: x.label }))),
    h("p", { class: "m-ve-x-summary" }, () => { const z = outSize(); return `${z.width} × ${z.height} · ${ex.fps()} fps · ${fmt().label}`; }),
    h(Toggle, { class: "m-ve-x-notify", value: live(() => ex.notify()), onChange: (v: boolean | null) => ex.notify.set(!!v), label: live(() => L().notify ?? t`Notify me when it is done`) }),
    () => (ex.can() ? null : h("p", { class: "m-ve-x-note", role: "note" }, L().exportUnavailable ?? t`Export needs an encoder or a recorder: pass one to the editor.`)),
    () => (hasProgress() ? untrack(() => h(Progress, { class: "m-ve-x-progress", value: live(() => percent()), label: live(() => (ex.running() ? L().exporting ?? t`Exporting…` : L().exportDone ?? t`Export finished`)), showValue: true, smooth: !still(props.motion), tone: live(() => (ex.running() ? "primary" : "success")) })) : null),
    () => { const e = ex.error(); return e ? h("p", { class: "m-ve-x-error", role: "alert" }, e) : null; });
  const exportFoot = (): Element => h("div", { class: "m-ve-x-foot" },
    () => (ex.running() ? untrack(() => h(Button, { class: "m-ve-x-cancel", variant: "ghost", onClick: () => job?.abort() }, L().cancel ?? t`Cancel`))
      : untrack(() => h(Button, { class: "m-ve-x-close", variant: "ghost", onClick: () => ex.open.set(false) }, L().close ?? t`Close`))),
    () => { const u = ex.url(); return u ? untrack(() => h(Button, { class: "m-ve-x-download", variant: "secondary", icon: download, href: u as `${string}:${string}`, download: `${slug(projectName())}.${fmt().ext}`, ref: (el: HTMLElement) => { doneEl = el; } }, L().download ?? t`Download`)) : null; },
    h(Button, { class: "m-ve-x-start", variant: "primary", loading: () => ex.running(), disabled: () => !ex.can(), onClick: () => void startExport() }, () => L().startExport ?? t`Export`));

  // ------------------------------------------------------------------ keyboard (focus inside the editor)
  const keyOf = (a: EditorAction): string | false => { const k = props.keymap?.[a]; return k === undefined ? EDITOR_KEYS[a] : k; };
  const actions: Record<EditorAction, () => void> = {
    playPause: () => { if (untrack(tp.playing)) tp.pause(); else { if (untrack(tp.rate) !== 1) tp.setRate(1); tp.play(); } },
    undo, redo, export: openExport, saveVersion: () => { if (props.versions !== false) saveVersion(); },
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || typing(e.target)) return;
    for (const a of Object.keys(EDITOR_KEYS) as EditorAction[]) {
      const combo = keyOf(a);
      if (!combo || !keyMatches(e, combo)) continue;
      if (a === "playPause" && (e.target as Element | null)?.closest?.("button, a, [role=slider], [role=tab], [role=radio], [role=switch], [role=menuitem]")) return;
      e.preventDefault();
      actions[a]();
      return;
    }
  };

  // ------------------------------------------------------------------ api
  const api: EditorApi = {
    studio: s, transport: tp,
    get timeline() { return timelineApi; }, get viewer() { return viewerApi; },
    open: (list) => importAll(list, true), addText, setAspect, openExport,
    panel: () => untrack(panel), setPanel,
    get root() { return root; },
  };
  const slot = (x: Slot): unknown => (typeof x === "function" ? (x as (a: EditorApi) => unknown)(api) : x);

  // ------------------------------------------------------------------ layout
  const zoom = signal(80);
  const viewer = h("div", { class: "m-ve-monitor" }, h(VideoViewer, {
    idle: 2200, ...props.viewerProps, studio: s, transport: tp, effects: fxp()?.render, motion: props.motion,
    onReady: (a: ViewerApi) => { viewerApi = a; props.viewerProps?.onReady?.(a); },
  }));
  const tlOver = signal(false);
  const timelineThumbs = (c: Clip): readonly string[] => { const mid = mediaIdOf(c), m = mid ? untrack(s.project).media?.find((x) => x.id === mid) : undefined, th = m && thumbOf(m); return th ? [th] : []; };
  // one timeline for every width: headers and row height follow the breakpoint reactively (no rebuild)
  const timeline = h("div", { class: () => cx("m-ve-timeline", tlOver() && "is-over") }, h(MediaTimeline, {
    thumbnails: timelineThumbs, ...props.timelineProps, studio: s, transport: tp, motion: props.motion as MaybeFn<boolean | "none" | undefined>,
    zoom: live(() => zoom()), setZoom: (z: number) => zoom.set(z),
    headers: () => val(props.timelineProps?.headers) ?? !narrow(), trackHeight: () => val(props.timelineProps?.trackHeight) ?? (narrow() ? 44 : 52),
    onReady: (a: TimelineApi) => { timelineApi = a; props.timelineProps?.onReady?.(a); },
  })) as HTMLElement;
  onCleanup(dropzone(timeline, { accept: ACCEPT, onFiles: (f) => void importAll(f, true), onOver: (v) => tlOver.set(v) }));

  const topBar = props.topBar === false ? null : h(Toolbar, {
    class: "m-ve-top", label: () => L().topBar ?? t`Editor`,
    end: [
      () => (background() ? untrack(() => h(Button, { class: "m-ve-bg-export", size: "sm", variant: "ghost", onClick: () => ex.open.set(true), "aria-label": live(() => `${L().exporting ?? t`Exporting…`} ${percent()}%`) },
        h(Progress, { value: live(() => percent()), size: "sm", decorative: true, class: "m-ve-bg-bar" }), h("span", { class: "m-ve-bg-pct", "aria-hidden": "true" }, () => `${percent()}%`))) : null),
      untrack(() => slot(props.topEnd)),
      props.versions === false ? null : h(Menu, { class: "m-ve-versions", size: "sm", variant: "ghost", icon: history, label: () => L().versions ?? t`Versions`, items: versionItems }),
      props.file === false ? null : h(Menu, { class: "m-ve-file-menu", size: "sm", variant: "ghost", icon: filesIcon, label: () => L().project ?? t`Project`, items: fileItems }),
      () => (narrow() ? untrack(() => h(IconButton, { class: "m-ve-sheet-btn", size: "sm", icon: glyph(panelLeft), label: () => L().panels ?? t`Panels`, pressed: () => sheet(), onClick: () => sheet.set(!untrack(sheet)) })) : null),
      props.export === false ? null : h(Button, { class: "m-ve-export-btn", size: "sm", variant: "primary", icon: download, onClick: openExport, ref: (el: Element) => { exportBtn = el; }, "aria-keyshortcuts": "Control+E" }, () => L().export ?? t`Export`),
    ],
  },
  h("span", { class: "m-ve-brand", "aria-hidden": "true" }, glyph(film)),
  h(TextInput, { class: "m-ve-name", value: live(() => s.project().name ?? ""), placeholder: L().untitled ?? t`Untitled video`, "aria-label": live(() => L().name ?? t`Project name`), onChange: (v: string) => soon("project-name", () => s.do("patch", { name: v })) }),
  undoEl = h(IconButton, { class: "m-ve-undo", size: "sm", icon: glyph(undoIcon), label: () => L().undo ?? t`Undo`, disabled: () => !s.history.canUndo(), onClick: undo, "aria-keyshortcuts": "Control+Z" }) as Element,
  redoEl = h(IconButton, { class: "m-ve-redo", size: "sm", icon: glyph(redoIcon), label: () => L().redo ?? t`Redo`, disabled: () => !s.history.canRedo(), onClick: redo, "aria-keyshortcuts": "Control+Shift+Z" }) as Element,
  props.aspect === false ? null : (aspectEl = h("div", { class: "m-ve-aspect" }, h(Segmented<EditorAspect>, {
    size: "sm" as const, indicator: "slide", "aria-label": L().aspect ?? t`Canvas shape`, value: live(() => curAspect()), onChange: (v: EditorAspect | null) => { if (v) setAspect(v); },
    options: live(() => [
      { value: "16:9" as const, label: "16:9", title: L().landscape ?? t`Landscape` },
      { value: "9:16" as const, label: "9:16", title: L().portrait ?? t`Portrait` },
      { value: "1:1" as const, label: "1:1", title: L().square ?? t`Square` },
    ]),
  })) as HTMLElement),
  untrack(() => slot(props.topStart)));

  const hasPanels = (): boolean => tabs().length > 0;
  root = h("div", {
    class: () => cx("m-ve", narrow() && "is-narrow", !hasPanels() && "is-bare", still(props.motion) && "is-still", val(props.class)),
    role: "region", "aria-label": () => L().editor ?? t`Video editor`, id,
    "aria-keyshortcuts": "Space Control+Z Control+Shift+Z Control+E Control+S", onKeyDown,
  },
  topBar,
  h("div", { class: "m-ve-body" },
    h("div", { class: "m-ve-main" }, h(Splitter, { class: "m-ve-split", orientation: "vertical", start: viewer, end: timeline, initial: props.split ?? 0.56, min: 0.2, label: L().split ?? t`Resize the monitor and the timeline` })),
    () => (!narrow() && hasPanels() ? untrack(() => h("aside", { class: "m-ve-side", "aria-label": L().panels ?? t`Panels` }, panelTabs())) : null)),
  () => (narrow() && hasPanels() ? untrack(() => h(Drawer, {
    open: live(() => sheet()), onClose: () => sheet.set(false), side: "bottom", modal: false, snapPoints: [0.5, 0.9], class: "m-ve-sheet",
    title: live(() => L().panels ?? t`Panels`), motion: !still(props.motion), children: () => untrack(panelTabs),
  })) : null),
  props.export === false ? null : h(Dialog, { open: live(() => ex.open()), onClose: () => ex.open.set(false), title: live(() => L().exportTitle ?? t`Export video`), size: "sm", class: "m-ve-dialog", motion: still(props.motion) ? "none" : "scale", footer: exportFoot(), children: exportBody() }),
  fileInput, jsonInput,
  h("div", { class: "m-sr-only", "aria-live": "polite" }, said)) as HTMLElement;
  observeSize(root, (sz) => width.set(sz.width));

  if (props.files?.length) { const list = props.files; queueMicrotask(() => void importAll(list, true)); }
  // after the timeline's own ready (a microtask queued while it was built)
  queueMicrotask(() => props.onReady?.(api));
  return root;
}
