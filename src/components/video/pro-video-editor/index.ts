// ProVideoEditor (march/video): the professional video editor. Folder: src/components/video/pro-video-editor/.
//   <ProVideoEditor project={p} effects={{ list: vfxEffectList, render: vfxEffects() }} encoder={encoder} />
// The friendly VideoEditor (march/studio: program monitor, multi-track MediaTimeline, media, text, inspector, effects
// through march/vfx, versions, export) with the professional panels on the same studio: Bins (MediaBins: folders,
// smart collections, search), Source (VideoMonitor: marks, J-K-L, insert / overwrite as three-point edits), Speed
// (TimeRemapEditor: ramps, reverse, freeze), Color (a primary grade stored as the clip's "grade" effect and drawn by
// march/video/pro/color/effect) and Trim (TrimMonitor on the cut at the playhead: ripple and roll). Every edit is a
// studio operation (march/video/pro/ops), so undo, redo, versions and co-editing cover all of it. Timeline clips
// carry badges for speed, grade and nesting.
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop studio, project, transport, effects, bins, source, speed, color, trim, badges, *Props, labels, motion
//   STATE source media, source marks
//   DERIVE selected clip; the cut at the playhead (outgoing / incoming clip); the clip's grade and speed
//   COMPOSE VideoEditor, MediaBins, VideoMonitor, TimeRemapEditor, TrimMonitor, AdjustSlider, Badge, Button, Empty
//   EXTEND studio ops (installPro: three-point edits, trim mode, nest; the "remap" time map)
//   ON open (bins) → source monitor; insert / overwrite (source monitor) → studio op at the playhead
//   ON trim (trim monitor) → rippleTrim / rollEdit; grade slider commit → updateClip
//   RESPECT reduced-motion / motion off: still(props.motion) for every part
//   TRANSLATE text (labels)
//   EMIT ready (editor api + pro api)
//   CLEANUP op registration, trim renderers
import "./pro-video-editor.css";
import { signal, computed, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { studio as makeStudio, transport as makeTransport } from "../../../studio/core.ts";
import { emptyProject, addTrack, clipEnd, sourceTime, trackClips, type Clip, type MediaRef, type Project } from "../../../studio/model.ts";
import { renderer, type Renderer } from "../../../studio/render.ts";
import { vfxEffects, vfxEffectList } from "../../../studio/vfx.ts";
import { installPro } from "../../../video/pro/ops.ts";
import type { Marks, SourceRange } from "../../../video/pro/edit.ts";
import { remapOf } from "../../../video/pro/remap.ts";
import { binsOf, type BinItem, type BinState } from "../../../video/pro/bins.ts";
import { createGraph, gradeOf, withGrade, updateNode, type GradeGraph, type Primaries, type Wheel } from "../../../video/pro/color/grade.ts";
import { gradeEffects } from "../../../video/pro/color/effect.ts";
import { VideoEditor, type VideoEditorProps, type VideoEditorLabels, type EditorApi, type EditorPanelSpec, type EffectsProvider } from "../../studio/video-editor/index.ts";
import { MediaBins, type MediaBinsProps } from "../media-bins/index.ts";
import { VideoMonitor, type VideoMonitorProps, type MonitorEdit } from "../video-monitor/index.ts";
import { TimeRemapEditor, type TimeRemapEditorProps } from "../time-remap-editor/index.ts";
import { TrimMonitor, type TrimMonitorProps, type TrimMonitorSide } from "../trim-monitor/index.ts";
import { AdjustSlider } from "../../photo/adjust-slider/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { folder } from "../../../icons/glyphs/folder.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { gauge } from "../../../icons/glyphs/gauge.ts";
import { palette } from "../../../icons/glyphs/palette.ts";
import { columns } from "../../../icons/glyphs/columns.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Texts of the editor and of the pro panels. @tr Düzenleyicinin ve profesyonel panellerin metinleri. */
export interface ProVideoEditorLabels extends VideoEditorLabels {
  bins?: string; source?: string; speed?: string; color?: string; trim?: string;
  noSource?: string; noSourceHint?: string; noClip?: string; noClipHint?: string; noCut?: string; noCutHint?: string;
  insert?: string; overwrite?: string; resetGrade?: string; grade?: string;
  temperature?: string; tint?: string; lift?: string; gamma?: string; gain?: string; contrast?: string; saturation?: string; hue?: string;
  ramp?: string; nested?: string;
}

/** What `onReady` gets: the VideoEditor api plus the pro actions. @tr `onReady`'nin aldığı: VideoEditor api'si ve profesyonel eylemler. */
export interface ProEditorApi extends EditorApi {
  /** Load a media item (or its id) into the source monitor, optionally with marks. */
  loadSource(media: MediaRef | string, marks?: { in?: number | undefined; out?: number | undefined } | undefined): void;
  /** The media in the source monitor (reactive). */
  source(): MediaRef | null;
  /** Three-point insert / overwrite of the source at the playhead (marks: the source monitor's unless given). */
  insert(marks?: Marks | undefined): void;
  overwrite(marks?: Marks | undefined): void;
}

/** A primary of the grade panel: label, range and how its value maps onto the corrector. */
interface Prim { key: string; label: () => string; min: number; max: number; gradient?: "temperature" | "tint" | "hue" | "saturation" | "light" | undefined; get(p: Primaries): number; set(p: Primaries, v: number): Primaries }

export interface ProVideoEditorProps extends Omit<VideoEditorProps, "labels" | "onReady" | "effects"> {
  /** The effects (list + runner); default every registered march/vfx filter (`vfxEffectList`, `vfxEffects()`); false: none (the grade still draws). @tr Efektler; varsayılan kayıtlı march/vfx süzgeçleri; false: yok (renk düzeltme yine çizilir). */
  effects?: EffectsProvider | false | undefined;
  /** The Bins panel (default true). @tr Klasörler paneli (varsayılan true). */
  bins?: boolean | undefined;
  /** The Source monitor panel (default true). @tr Kaynak monitörü paneli (varsayılan true). */
  source?: boolean | undefined;
  /** The Speed panel (default true). @tr Hız paneli (varsayılan true). */
  speed?: boolean | undefined;
  /** The Color panel (default true). @tr Renk paneli (varsayılan true). */
  color?: boolean | undefined;
  /** The Trim panel (default true). @tr Kırpma paneli (varsayılan true). */
  trim?: boolean | undefined;
  /** Speed, grade and nest badges on timeline clips (default true). @tr Zaman çizelgesi kliplerinde hız, renk ve iç içe rozetleri (varsayılan true). */
  badges?: boolean | undefined;
  /** Props handed to MediaBins. @tr MediaBins'e verilen özellikler. */
  binsProps?: Partial<MediaBinsProps> | undefined;
  /** Props handed to the source VideoMonitor. @tr Kaynak VideoMonitor'e verilen özellikler. */
  sourceProps?: Partial<VideoMonitorProps> | undefined;
  /** Props handed to TimeRemapEditor. @tr TimeRemapEditor'e verilen özellikler. */
  remapProps?: Partial<TimeRemapEditorProps> | undefined;
  /** Props handed to TrimMonitor. @tr TrimMonitor'e verilen özellikler. */
  trimProps?: Partial<TrimMonitorProps> | undefined;
  /** Own texts (the VideoEditor's and the pro panels'). @tr Kendi metinleriniz. */
  labels?: ProVideoEditorLabels | undefined;
  /** Called once with the api (the editor's and the pro actions). @tr Api ile bir kez çağrılır. */
  onReady?: ((api: ProEditorApi) => void) | undefined;
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-4;
/** The props ProVideoEditor keeps for itself (the rest go to VideoEditor). */
const PRO_KEYS = new Set(["bins", "source", "speed", "color", "trim", "badges", "binsProps", "sourceProps", "remapProps", "trimProps"]);

/** The starting project: two video and two audio tracks, 1080p. @tr Başlangıç projesi: iki görüntü, iki ses izi. */
export function proProject(name: string = t`Untitled sequence`): Project {
  let p = emptyProject({ name });
  for (const [kind, n] of [["video", "V2"], ["video", "V1"], ["audio", "A1"], ["audio", "A2"]] as const) p = addTrack(p, { kind, name: n });
  return p;
}

/** The cut nearest to `t` on a track: the outgoing and incoming clips that touch there. @tr Bir izde `t`'ye en yakın kesme. */
export function cutAt(p: Project, track: string, t: number): { a: Clip; b: Clip; at: number } | null {
  const list = trackClips(p, track);
  let best: { a: Clip; b: Clip; at: number } | null = null;
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i]!, b = list[i + 1]!;
    if (!near(clipEnd(a), b.start)) continue;
    if (!best || Math.abs(b.start - t) < Math.abs(best.at - t)) best = { a, b, at: b.start };
  }
  return best;
}

/** `<ProVideoEditor project={p} effects={{ list: vfxEffectList, render: vfxEffects() }} />` */
export function ProVideoEditor(props: ProVideoEditorProps): Element {
  const L = (): ProVideoEditorLabels => props.labels ?? {};
  onCleanup(installPro());
  const s = props.studio ?? makeStudio(props.project ?? proProject(L().untitled));
  const tp = props.transport ?? makeTransport({ duration: () => s.duration(), time: untrack(s.playhead) });
  const fps = (): number => s.project().fps || 30;
  const motion = (): false | undefined => (still(props.motion) ? false : undefined);
  let api: EditorApi | null = null;

  // ------------------------------------------------------------------ effects: march/vfx (or the app's) + the grade
  const inner: EffectsProvider | null = props.effects === false ? null : props.effects ?? { list: vfxEffectList, render: vfxEffects() };
  const effects: EffectsProvider | false = props.color === false ? inner ?? false
    : { list: () => inner?.list() ?? [], render: gradeEffects(inner?.render, { fps: untrack(fps) }) };
  // effects={false} with the Color panel: the grade still draws, without an (empty) Effects panel
  const effectsPanel = inner ? undefined : false;
  if (!props.effects && inner?.render && "dispose" in inner.render) onCleanup(() => (inner.render as unknown as { dispose(): void }).dispose());

  const selected = computed((): Clip | null => { const p = s.project(), ids = s.selection(); return p.clips.find((c) => ids.includes(c.id)) ?? null; });
  const empty = (title: () => string, hint: () => string): unknown => h(Empty, { size: "sm", title }, hint);

  // ------------------------------------------------------------------ source monitor and three-point edits
  const source = signal<MediaRef | null>(null);
  const marks = signal<{ in: number | null; out: number | null }>({ in: null, out: null });
  const rangeOf = (m: MediaRef): SourceRange => ({ source: { media: m.id }, in: 0, out: m.duration ?? 5, video: m.kind !== "audio", audio: m.kind === "image" ? 0 : 1, name: m.name });
  const edit = (op: "insertEdit" | "overwriteEdit", own?: Marks | MonitorEdit): void => {
    const m = untrack(source);
    if (!m) return;
    const mk = untrack(marks), o = (own ?? {}) as Marks & Partial<MonitorEdit>;
    const sourceIn = o.sourceIn ?? o.in ?? mk.in ?? undefined, sourceOut = o.sourceOut ?? o.out ?? mk.out ?? undefined;
    s.do(op, rangeOf(m), { ...o, sourceIn, sourceOut, playhead: untrack(s.playhead), sourceDuration: m.duration });
  };
  const loadSource = (m: MediaRef | string, mk?: { in?: number | undefined; out?: number | undefined }): void => {
    const media = typeof m === "string" ? (untrack(s.project).media ?? []).find((x) => x.id === m) : m;
    if (!media) return;
    source.set(media);
    marks.set({ in: mk?.in ?? null, out: mk?.out ?? null });
    if (props.source !== false) api?.setPanel("source");
  };
  const sourcePanel = (): unknown => () => {
    const m = source();
    if (!m) return empty(() => L().noSource ?? t`No clip in the source monitor`, () => L().noSourceHint ?? t`Open a clip from the bins (Enter or double-click).`);
    return untrack(() => h("div", { class: "m-pve-source" },
      h(VideoMonitor, {
        mode: "source", src: m.proxy ?? m.src, fps: m.fps ?? fps(), width: m.width ?? 1920, height: m.height ?? 1080, duration: m.duration,
        get markIn() { return marks().in; }, get markOut() { return marks().out; },
        onMarksChange: (x: { in: number | null; out: number | null }) => marks.set(x),
        onInsert: (e: MonitorEdit) => edit("insertEdit", e), onOverwrite: (e: MonitorEdit) => edit("overwriteEdit", e),
        motion: motion(), ...props.sourceProps,
      }),
      h("div", { class: "m-pve-source-actions" },
        h(Button, { size: "sm", variant: "secondary", class: "m-pve-insert", onClick: () => edit("insertEdit") }, () => L().insert ?? t`Insert at playhead`),
        h(Button, { size: "sm", variant: "secondary", class: "m-pve-overwrite", onClick: () => edit("overwriteEdit") }, () => L().overwrite ?? t`Overwrite at playhead`))));
  };

  // ------------------------------------------------------------------ bins (project.ext.bins)
  const binsPanel = (): unknown => h(MediaBins, {
    get value() { return binsOf(s.project()); },
    onChange: (v: BinState) => { const p = untrack(s.project); s.do("patch", { ext: { ...(p.ext ?? {}), bins: v } }); },
    get media() { return s.project().media ?? []; },
    fps: untrack(fps),
    onOpen: (item: BinItem, m: MediaRef | undefined) => { if (m) loadSource(m, item.kind === "subclip" ? { in: item.in, out: item.out } : undefined); },
    onImport: (files: File[]) => { void api?.open(files); },
    motion: motion() ?? true, ...props.binsProps,
  });

  // ------------------------------------------------------------------ speed (time remap of the selected clip)
  const speedPanel = (): unknown => () => {
    const c = selected();
    if (!c) return empty(() => L().noClip ?? t`No clip selected`, () => L().noClipHint ?? t`Select a clip on the timeline.`);
    return untrack(() => h(TimeRemapEditor, {
      get clip() { return selected() ?? c; }, fps: fps(), get time() { return s.playhead(); },
      onChange: (x: Clip) => { s.do("updateClip", x.id, { in: x.in, out: x.out, speed: x.speed, timeMap: x.timeMap, ext: x.ext }); },
      motion: motion() ?? true, ...props.remapProps,
    }));
  };

  // ------------------------------------------------------------------ color (one corrector node of the clip's grade)
  const wheel = (k: "lift" | "gamma" | "gain"): Pick<Prim, "get" | "set"> => ({
    get: (p) => Math.round(p[k].master * 200), set: (p, v) => ({ ...p, [k]: { ...p[k], master: v / 200 } as Wheel }),
  });
  const PRIMS: Prim[] = [
    { key: "temperature", label: () => L().temperature ?? t`Temperature`, min: -100, max: 100, gradient: "temperature", get: (p) => Math.round(p.temperature * 100), set: (p, v) => ({ ...p, temperature: v / 100 }) },
    { key: "tint", label: () => L().tint ?? t`Tint`, min: -100, max: 100, gradient: "tint", get: (p) => Math.round(p.tint * 100), set: (p, v) => ({ ...p, tint: v / 100 }) },
    { key: "lift", label: () => L().lift ?? t`Lift`, min: -100, max: 100, gradient: "light", ...wheel("lift") },
    { key: "gamma", label: () => L().gamma ?? t`Gamma`, min: -100, max: 100, gradient: "light", ...wheel("gamma") },
    { key: "gain", label: () => L().gain ?? t`Gain`, min: -100, max: 100, gradient: "light", ...wheel("gain") },
    { key: "contrast", label: () => L().contrast ?? t`Contrast`, min: -100, max: 100, get: (p) => Math.round((p.contrast - 1) * 100), set: (p, v) => ({ ...p, contrast: 1 + v / 100 }) },
    { key: "saturation", label: () => L().saturation ?? t`Saturation`, min: -100, max: 100, gradient: "saturation", get: (p) => Math.round((p.saturation - 1) * 100), set: (p, v) => ({ ...p, saturation: 1 + v / 100 }) },
    { key: "hue", label: () => L().hue ?? t`Hue`, min: -180, max: 180, gradient: "hue", get: (p) => Math.round(p.hue), set: (p, v) => ({ ...p, hue: v }) },
  ];
  const graphOf = (c: Clip): GradeGraph => gradeOf(c) ?? createGraph(1);
  const nodeOf = (g: GradeGraph) => g.nodes.find((n) => n.kind === "corrector" && n.corrector);
  const setGrade = (c: Clip, g: GradeGraph | undefined): void => { s.do("updateClip", c.id, { effects: withGrade(c, g).effects }); };
  const colorPanel = (): unknown => () => {
    const c = selected();
    if (!c) return empty(() => L().noClip ?? t`No clip selected`, () => L().noClipHint ?? t`Select a clip on the timeline.`);
    const id = c.id;
    return untrack(() => h("div", { class: "m-pve-color", role: "group", "aria-label": () => L().grade ?? t`Primary grade` },
      ...PRIMS.map((pr) => h(AdjustSlider, {
        class: "m-pve-prim", label: pr.label, min: pr.min, max: pr.max, step: 1, default: 0, gradient: pr.gradient, motion: !motion() && props.motion !== false,
        get value() { const x = selected(); const n = x && x.id === id ? nodeOf(graphOf(x)) : undefined; return n?.corrector ? pr.get(n.corrector.primaries) : 0; },
        onCommit: (v: number) => {
          const x = untrack(selected);
          if (!x) return;
          const g = graphOf(x), n = nodeOf(g);
          if (!n?.corrector) return;
          setGrade(x, updateNode(g, n.id, { corrector: { ...n.corrector, primaries: pr.set(n.corrector.primaries, v) } }));
        },
      })),
      h(Button, { size: "sm", variant: "ghost", class: "m-pve-reset", disabled: () => !selected() || !gradeOf(selected()!), onClick: () => { const x = untrack(selected); if (x) setGrade(x, undefined); } },
        () => L().resetGrade ?? t`Reset grade`)));
  };

  // ------------------------------------------------------------------ trim (the cut at the playhead)
  const trimTrack = computed((): string | null => selected()?.track ?? s.project().tracks.find((x) => x.kind === "video")?.id ?? null);
  const cut = computed(() => { const tr0 = trimTrack(); return tr0 ? cutAt(s.project(), tr0, s.playhead()) : null; });
  const renderers = new Map<HTMLCanvasElement, Renderer>();
  onCleanup(() => { for (const r of renderers.values()) r.dispose(); renderers.clear(); });
  const drawSide = (side: "a" | "b", _t: number, canvas: HTMLCanvasElement): Promise<void> | void => {
    const k = untrack(cut);
    if (!k) return;
    let r = renderers.get(canvas);
    if (!r) { r = renderer(() => s.project(), { canvas, effects: effects ? effects.render : undefined }); renderers.set(canvas, r); }
    return r.drawAt(side === "a" ? k.at - 1 / untrack(fps) : k.at);
  };
  const onTrim = ({ side, frames }: { side: TrimMonitorSide; frames: number }): void => {
    const k = untrack(cut);
    if (!k) return;
    const d = frames / untrack(fps), track = k.a.track;
    if (side === "roll") s.do("rollEdit", track, k.a.id, k.b.id, d);
    else if (side === "a") s.do("rippleTrim", { track, clip: k.a.id, side: "out" }, d);
    else s.do("rippleTrim", { track, clip: k.b.id, side: "in" }, d);
    const p = untrack(s.project), a = p.clips.find((x) => x.id === k.a.id);
    if (a) s.setPlayhead(clipEnd(a));
  };
  const trimPanel = (): unknown => () => {
    const k = cut();
    if (!k) return empty(() => L().noCut ?? t`No cut here`, () => L().noCutHint ?? t`Move the playhead near a cut between two clips.`);
    return untrack(() => h(TrimMonitor, {
      renderSide: drawSide, fps: fps(), width: s.project().width, height: s.project().height,
      get aTime() { const x = cut(); return x ? sourceTime(x.a, x.at - 1 / fps()) : 0; },
      get bTime() { const x = cut(); return x ? sourceTime(x.b, x.at) : 0; },
      onTrim, motion: motion() ?? true, ...props.trimProps,
    }));
  };

  // ------------------------------------------------------------------ timeline badges (speed, grade, nest)
  const badges = (c: Clip): Node | null => {
    const out: unknown[] = [];
    if (remapOf(c)) out.push(h(Badge, { size: "xs", tone: "warn", class: "m-pve-badge" }, () => L().ramp ?? t`Ramp`));
    else if ((c.speed ?? 1) !== 1) out.push(h(Badge, { size: "xs", tone: "warn", class: "m-pve-badge" }, `${Math.round((c.speed ?? 1) * 100)}%`));
    if (gradeOf(c)) out.push(h(Badge, { size: "xs", tone: "info", dot: true, class: "m-pve-badge" }, "CC"));
    if (c.source && "sequence" in c.source) out.push(h(Badge, { size: "xs", tone: "primary", class: "m-pve-badge" }, () => L().nested ?? t`Nest`));
    return out.length ? (h("span", { class: "m-pve-badges" }, ...out) as Node) : null;
  };
  const ownBadges = props.timelineProps?.clipBadges;

  // ------------------------------------------------------------------ the editor
  const pro: EditorPanelSpec[] = [];
  if (props.bins !== false) pro.push({ id: "bins", label: () => L().bins ?? t`Bins`, icon: folder, content: binsPanel });
  if (props.source !== false) pro.push({ id: "source", label: () => L().source ?? t`Source`, icon: film, content: sourcePanel });
  if (props.speed !== false) pro.push({ id: "speed", label: () => L().speed ?? t`Speed`, icon: gauge, content: speedPanel });
  if (props.color !== false) pro.push({ id: "color", label: () => L().color ?? t`Color`, icon: palette, content: colorPanel });
  if (props.trim !== false) pro.push({ id: "trim", label: () => L().trim ?? t`Trim`, icon: columns, content: trimPanel });

  // VideoEditor gets every prop it knows as it was given (getters stay getters: reactive props stay reactive), and ours
  const own: Record<string, unknown> = {
    studio: s, transport: tp, effects, effectsPanel: props.effectsPanel ?? effectsPanel,
    panels: [...pro, ...(props.panels ?? [])],
    timelineProps: { ...props.timelineProps, clipBadges: ownBadges ?? (props.badges === false ? undefined : badges) },
    class: () => cx("m-pve", val(props.class)),
    onReady: (a: EditorApi) => {
      api = a;
      const full = Object.assign(a, {
        loadSource, source: () => source(),
        insert: (m?: Marks) => edit("insertEdit", m), overwrite: (m?: Marks) => edit("overwriteEdit", m),
      }) as ProEditorApi;
      props.onReady?.(full);
    },
  };
  const given = Object.getOwnPropertyDescriptors(props) as Record<string, PropertyDescriptor>;
  const editor: Record<string, PropertyDescriptor> = {};
  for (const [k, d] of Object.entries(given)) if (!PRO_KEYS.has(k) && !(k in own)) editor[k] = d;
  if (!("panel" in given)) editor["panel"] = { value: pro[0]?.id, enumerable: true };
  for (const [k, v] of Object.entries(own)) editor[k] = { value: v, enumerable: true };
  return h(VideoEditor, Object.defineProperties({}, editor) as VideoEditorProps) as Element;
}
