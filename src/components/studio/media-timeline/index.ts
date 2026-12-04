// MediaTimeline (march/media): the multi-track editing timeline shared by the video editor, the audio editor and the
// recording studio. Folder: src/components/media/media-timeline/.
//   <MediaTimeline studio={s} transport={tp} bind:zoom={$zoom} bind:tool={$tool} />
// It draws a march/studio project (tracks, clips, markers) and edits it only through `studio.do(...)`, so every edit
// is one undo step and one co-editing operation. Drags preview the same pure operation on a copy of the project and
// commit it once on release. Only the clips inside the visible time range are in the DOM.
//
// Time direction: time runs along the inline direction. In a right-to-left page it runs right to left (the ruler, the
// clips, the playhead, drags and the arrow keys are mirrored together), as editors in RTL languages do.
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop studio, transport, zoom, tool, snap, snapThreshold, follow, trackHeight, fadeCurve, keymap, labels, motion, motions
//   READ prop renderClip, renderLane, thumbnails, clipBadges, trackHeader, toolbarStart, toolbarEnd
//   READ prop headers, trackHeight (MaybeFn: switch without a rebuild)
//   EXPOSE timeAt(clientX) (RTL, scroll, zoom), trackAt(clientY) on the api
//   STATE preview (project while dragging), scroll, viewport width, snap guide, active clip, renaming marker, announcement
//   DERIVE shown project = preview ?? studio.project; rows = trackLayout; visible range = visibleRange(scroll, width, zoom)
//   DERIVE visible clips = clipsInRange (VIRTUALIZE list); ruler ticks of the visible range
//   WRITE zoom (bind:zoom), tool (bind:tool)
//   COMPOSE Toolbar, Segmented (tools), IconButton (magnet, zoom, track toggles), TimeRuler, Waveform, Picture, PopoverPanel, TextInput
//   ROLE grid (rows = tracks owning their header and clips), gridcell (clip), rowheader (track header)
//   ARIA activedescendant, selected, multiselectable, pressed (toggles), owns
//   ON pointerdown clip → DRAG (pointerDrag): move | trim | roll | slip | slide | fade | blade split | hand pan
//   ON pointerdown marker → DRAG move marker; ON dblclick marker → rename (PopoverPanel + TextInput)
//   ON dblclick clip → EMIT clipDoubleClick
//   ON wheel WITH ctrl → zoom around the pointer
//   ON key (keymap): tools, split, marker, delete / ripple delete, undo / redo, duplicate, play, J/K/L, zoom, Home|End, arrows, Escape
//   MIRROR rtl (time flows along the inline direction)
//   ANIMATE move (FLIP by transform), add (pop), split (blade flash), snap guide (fade) — each replaceable or off
//   RESPECT reduced-motion / motion off: still(props.motion)
//   TIMER frame: playhead written in the engine's write phase while playing; follow scrolls in the same phase
//   OBSERVE size (scroller, header column)
//   TRANSLATE text (labels), FORMAT time (timecode)
//   EMIT select, edit, seek, zoom, toolChange, clipDoubleClick, ready
//   CLEANUP op listener, frame loop
import "./media-timeline.css";
import { clamp } from "../../../core/util.ts";
import { signal, computed, effect, untrack, onCleanup, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, glyph, setStyle, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { model, live } from "../../../forms/util.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { observeSize } from "../../../ui/observe.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { applyOp, type Studio, type Transport, type StudioOp } from "../../../studio/core.ts";
import { clipEnd, clipLength, clipById, trackClips, snapTargets, snap as snapTo, snapSpan, timecode, type Clip, type Track, type Project, type FadeCurve, type SnapTarget } from "../../../studio/model.ts";
import { clampZoom, zoomAround, fitZoom, visibleRange, clipsInRange, trackLayout, rowAt, rulerSteps, gridStep, followScroll, rulerLabel } from "../../../studio/view.ts";
import { fadeCurve } from "../../../studio/audio.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { TimeRuler, type TimeTick } from "../../data/time-ruler/index.ts";
import { PopoverPanel } from "../../overlays/popover/index.ts";
import { Waveform } from "../../media/waveform/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { heading } from "../../../icons/glyphs/heading.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { layers } from "../../../icons/glyphs/layers.ts";
import { rows as rowsIcon } from "../../../icons/glyphs/rows.ts";
import { headphones } from "../../../icons/glyphs/headphones.ts";
import { lock } from "../../../icons/glyphs/lock.ts";
import { eye } from "../../../icons/glyphs/eye.ts";
import { eyeOff } from "../../../icons/glyphs/eyeOff.ts";
import * as I from "./icons.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** An editing tool. @tr Bir düzenleme aracı. */
export type TimelineTool = "select" | "blade" | "roll" | "slip" | "slide" | "hand";
const TOOLS: readonly TimelineTool[] = ["select", "blade", "roll", "slip", "slide", "hand"];

/**
 * The default shortcuts, by action. A combo is `mod+shift+alt+key` (`mod`: Ctrl, or ⌘ on a Mac); `|` separates
 * alternatives. ArrowLeft / ArrowRight mean "earlier" / "later" (swapped in right-to-left pages).
 * @tr Eyleme göre varsayılan kısayollar.
 */
export const TIMELINE_KEYS = {
  toolSelect: "v", toolBlade: "b", toolRoll: "n", toolSlip: "y", toolSlide: "u", toolHand: "h",
  split: "s", marker: "m", remove: "Delete|Backspace", rippleRemove: "shift+Delete|shift+Backspace",
  undo: "mod+z", redo: "mod+shift+z|mod+y", duplicate: "mod+d", playPause: "Space",
  shuttleBack: "j", shuttleStop: "k", shuttleForward: "l", zoomIn: "+|=", zoomOut: "-|_", zoomFit: "\\",
  start: "Home", end: "End", prev: "ArrowLeft", next: "ArrowRight", up: "ArrowUp", down: "ArrowDown",
  nudgeBack: "alt+ArrowLeft", nudgeForward: "alt+ArrowRight", nudgeBackMore: "alt+shift+ArrowLeft", nudgeForwardMore: "alt+shift+ArrowRight",
  deselect: "Escape",
} as const;
/** A keyboard action of the timeline. @tr Zaman çizelgesinin bir klavye eylemi. */
export type TimelineAction = keyof typeof TIMELINE_KEYS;

/** Does a key press match a combo (`mod+shift+z`, alternatives with `|`)? `key` is the (mirrored) key name. @tr Bir tuş basışı bir kısayola uyuyor mu? */
export function keyMatches(e: KeyboardEvent, combo: string, key = e.key): boolean {
  const pressed = key === " " ? "space" : key.toLowerCase();
  return combo.split("|").some((alt) => {
    const parts = alt === "+" ? ["+"] : alt.split("+");
    const want = parts.pop()!.toLowerCase();
    const mods = new Set(parts.map((p) => p.toLowerCase()));
    const punct = want.length === 1 && !/[a-z0-9]/.test(want);
    return want === pressed && mods.has("mod") === (e.ctrlKey || e.metaKey) && mods.has("alt") === e.altKey && (punct || mods.has("shift") === e.shiftKey);
  });
}

/** What the timeline hands to `onReady` and to the slots. @tr Zaman çizelgesinin `onReady`'ye ve yuvalara verdiği. */
export interface TimelineApi {
  playhead: () => number;
  selection: () => readonly string[];
  zoom: () => number;
  setZoom(z: number): void;
  seek(t: number): void;
  selectClips(ids: readonly string[] | null, add?: boolean): void;
  scrollTo(t: number): void;
  /** Seconds under a viewport x (RTL-aware; follows scroll and zoom). @tr Bir görünüm x'inin altındaki saniye (RTL'ye uyar; kaydırma ve yakınlaştırmayı izler). */
  timeAt(clientX: number): number;
  /** The track under a viewport y, or null outside the rows. @tr Bir görünüm y'sinin altındaki iz; satırların dışında null. */
  trackAt(clientY: number): Track | null;
  tool: () => TimelineTool;
  setTool(tool: TimelineTool): void;
  readonly root: HTMLElement | null;
}
/** What `renderClip` gets beside the clip and its track. @tr `renderClip`'in klip ve izinin yanında aldığı. */
export interface ClipRenderContext { zoom: () => number; selected: () => boolean; api: TimelineApi }
/** A named animation of the timeline, replaced by your own (or false). @tr Zaman çizelgesinin adlı bir animasyonu. */
export type TimelineMotion = ((el: HTMLElement, opts: { dx?: number; dy?: number }) => void | Played) | false;
/** A part you give: a node (text, element, list) or a function of the api that returns one. */
type Slot = Node | string | number | boolean | null | undefined | readonly unknown[] | ((api: TimelineApi) => unknown);
type Said = "split" | "move" | "trim" | "roll" | "slip" | "slide" | "remove" | "ripple" | "marker" | "markerMove" | "rename" | "fade" | "duplicate" | "nudge" | "undo" | "redo";

export interface MediaTimelineProps {
  /** The editing session (march/studio) whose project is drawn and edited. @tr Projesi çizilen ve düzenlenen düzenleme oturumu (march/studio). */
  studio: Studio;
  /** The play clock: the playhead follows it and seeking calls it. @tr Oynatma saati: oynatma başı onu izler, atlama onu çağırır. */
  transport?: Transport | undefined;
  /** Zoom in px per second (bind:zoom). Default 100. @tr Saniye başına px yakınlaştırma (bind:zoom). Varsayılan 100. */
  zoom?: number | undefined;
  /** Receives the new zoom (the setter half of bind:zoom). @tr Yeni yakınlaştırmayı alır (bind:zoom'un yazan yarısı). */
  setZoom?: ((z: number) => void) | undefined;
  /** Smallest and largest zoom, px per second. Default 2 and 4000. @tr En küçük ve en büyük yakınlaştırma, saniye başına px. Varsayılan 2 ve 4000. */
  minZoom?: number | undefined;
  /** Largest zoom, px per second. Default 4000. @tr En büyük yakınlaştırma. Varsayılan 4000. */
  maxZoom?: number | undefined;
  /** The editing tool (bind:tool): select, blade, roll, slip, slide or hand. Default select. @tr Düzenleme aracı (bind:tool). Varsayılan select. */
  tool?: TimelineTool | undefined;
  /** Receives the new tool (the setter half of bind:tool). @tr Yeni aracı alır (bind:tool'un yazan yarısı). */
  setTool?: ((tool: TimelineTool) => void) | undefined;
  /** Magnetic snapping at first (the magnet button toggles it; hold Ctrl / ⌘ to drag free). Default true. @tr Başta mıknatıslı yapışma (mıknatıs düğmesi açar / kapar; serbest sürükleme için Ctrl / ⌘ basılı). Varsayılan true. */
  snap?: boolean | undefined;
  /** Snapping distance in px. Default 8. @tr px cinsinden yapışma mesafesi. Varsayılan 8. */
  snapThreshold?: number | undefined;
  /** Keep the playhead in view while playing (page turns). Default true. @tr Oynarken oynatma başını görünür tut (sayfa çevirerek). Varsayılan true. */
  follow?: boolean | undefined;
  /** Row height of a track in px (a track's own height wins); may be a function. Default 56. @tr Bir izin satır yüksekliği, px (izin kendi yüksekliği önceliklidir); fonksiyon olabilir. Varsayılan 56. */
  trackHeight?: MaybeFn<number | undefined>;
  /** Curve of fades drawn with the fade handles. Default "equal-power". @tr Geçiş tutamaçlarıyla çizilen geçişlerin eğrisi. Varsayılan "equal-power". */
  fadeCurve?: FadeCurve | undefined;
  /** The ruler: true (default) or false. @tr Cetvel: true (varsayılan) ya da false. */
  ruler?: boolean | undefined;
  /** The track headers column: true (default) or false; may be a function (switched without a rebuild). @tr İz başlıkları sütunu: true (varsayılan) ya da false; fonksiyon olabilir (yeniden kurmadan değişir). */
  headers?: MaybeFn<boolean | undefined>;
  /** The marker lane under the ruler: true (default) or false. @tr Cetvelin altındaki işaret şeridi: true (varsayılan) ya da false. */
  markers?: boolean | undefined;
  /** The toolbar (tools, magnet, zoom): true (default) or false. @tr Araç çubuğu (araçlar, mıknatıs, yakınlaştırma): true (varsayılan) ya da false. */
  toolbar?: boolean | undefined;
  /** The playhead line across the lanes: true (default) or false. @tr Şeritler boyunca oynatma başı çizgisi: true (varsayılan) ya da false. */
  playhead?: boolean | undefined;
  /** Draws a clip's inside (null: the default drawing). @tr Bir klibin içini çizer (null: varsayılan çizim). */
  renderClip?: ((clip: Clip, track: Track, ctx: ClipRenderContext) => Node | null) | undefined;
  /** Replaces a lane's clip drawing for a track (null: the default lane). @tr Bir iz için şeridin klip çizimini değiştirir (null: varsayılan şerit). */
  renderLane?: ((track: Track, api: TimelineApi) => Node | null) | undefined;
  /** Filmstrip images of a video clip (drawn with Picture); without it a gradient. @tr Bir video klibinin film şeridi görselleri (Picture ile); yoksa bir renk geçişi. */
  thumbnails?: ((clip: Clip) => readonly string[]) | undefined;
  /** Small badges on a clip (speed, grade dot, nested icon). @tr Bir klip üzerinde küçük rozetler (hız, renk noktası, iç içe ikon). */
  clipBadges?: ((clip: Clip) => Node | null) | undefined;
  /** Extra controls appended to a track header. @tr Bir iz başlığına eklenen ek denetimler. */
  trackHeader?: ((track: Track, api: TimelineApi) => Node | null) | undefined;
  /** Content at the start of the toolbar (a node or `(api) => node`). @tr Araç çubuğunun başındaki içerik (düğüm ya da `(api) => düğüm`). */
  toolbarStart?: Slot;
  /** Content at the end of the toolbar (a node or `(api) => node`). @tr Araç çubuğunun sonundaki içerik (düğüm ya da `(api) => düğüm`). */
  toolbarEnd?: Slot;
  /** Own shortcuts by action (see TIMELINE_KEYS); false turns one off. @tr Eyleme göre kendi kısayolların (bkz. TIMELINE_KEYS); false birini kapatır. */
  keymap?: Partial<Record<TimelineAction, string | false>> | undefined;
  /** Animations: false or "none" turns them off (reduced motion is respected). @tr Animasyonlar: false ya da "none" kapatır (azaltılmış hareket gözetilir). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own animations by name: move (FLIP after an edit), add (new clip), split (blade flash), snap (guide); false turns one off. @tr Ada göre kendi animasyonların: move, add, split, snap; false birini kapatır. */
  motions?: { move?: TimelineMotion | undefined; add?: TimelineMotion | undefined; split?: TimelineMotion | undefined; snap?: TimelineMotion | undefined } | undefined;
  /**
   * Own texts: `timeline`, `toolbar`, `tools`, `select`, `blade`, `roll`, `slip`, `slide`, `hand`, `snap`, `zoomIn`,
   * `zoomOut`, `zoomFit`, `ruler`, `playhead`, `markers`, `rename`, `mute`, `solo`, `lock`, `hide`, `arm`, `track(track)`,
   * `clip(clip, track)`, `snapKind(kind)`, `announce(kind, detail)`.
   * @tr Kendi metinlerin: `timeline`, `toolbar`, `tools`, `select`, `blade`, `roll`, `slip`, `slide`, `hand`, `snap`, `zoomIn`, `zoomOut`, `zoomFit`, `ruler`, `playhead`, `markers`, `rename`, `mute`, `solo`, `lock`, `hide`, `arm`, `track(track)`, `clip(clip, track)`, `snapKind(kind)`, `announce(kind, detail)`.
   */
  labels?: {
    timeline?: string; toolbar?: string; tools?: string; select?: string; blade?: string; roll?: string; slip?: string; slide?: string; hand?: string;
    snap?: string; zoomIn?: string; zoomOut?: string; zoomFit?: string; ruler?: string; playhead?: string; markers?: string; rename?: string;
    mute?: string; solo?: string; lock?: string; hide?: string; arm?: string;
    track?: ((track: Track) => string) | undefined;
    clip?: ((clip: Clip, track: Track | undefined) => string) | undefined;
    snapKind?: ((kind: SnapTarget["kind"]) => string) | undefined;
    announce?: ((kind: Said, detail: string) => string) | undefined;
  } | undefined;
  /** Selection changed by the timeline (clicks, keys). @tr Seçim zaman çizelgesince değişti (tıklama, tuşlar). */
  onSelect?: ((ids: readonly string[]) => void) | undefined;
  /** An edit was made here (the studio operation). @tr Burada bir düzenleme yapıldı (stüdyo işlemi). */
  onEdit?: ((op: StudioOp) => void) | undefined;
  /** The playhead was moved here, s. @tr Oynatma başı burada taşındı, s. */
  onSeek?: ((t: number) => void) | undefined;
  /** The zoom changed, px per second. @tr Yakınlaştırma değişti, saniye başına px. */
  onZoom?: ((z: number) => void) | undefined;
  /** The tool changed. @tr Araç değişti. */
  onToolChange?: ((tool: TimelineTool) => void) | undefined;
  /** A clip was double-clicked (open it in an editor). @tr Bir klibe çift tıklandı (bir düzenleyicide açın). */
  onClipDoubleClick?: ((clip: Clip) => void) | undefined;
  /** Called once with the timeline's api (for editors built on it). @tr Zaman çizelgesinin api'siyle bir kez çağrılır (üzerine kurulan düzenleyiciler için). */
  onReady?: ((api: TimelineApi) => void) | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

type L = NonNullable<MediaTimelineProps["labels"]>;
const KIND_ICON: Record<string, typeof film> = { video: film, audio: music, text: heading, effect: sparkles, adjustment: layers };
const KNOWN = new Set(Object.keys(KIND_ICON));
const EPS = 1e-3;
type Drag = { op: string; args: unknown[]; said: Said; detail: string } | null;

/** `<MediaTimeline studio={s} transport={tp} bind:zoom={$zoom} bind:tool={$tool} onEdit={(op) => channel.send(op)} />` */
export function MediaTimeline(props: MediaTimelineProps): Element {
  const s = untrack(() => props.studio);
  const tp = untrack(() => props.transport);
  const id = uid("m-mtl");
  const L = (): L => props.labels ?? {};
  const [zoom, writeZoom] = model<number>(props, 100, "zoom");
  const [tool, writeTool] = model<TimelineTool>(props, "select", "tool");
  const preview = signal<Project | null>(null);
  const project = computed(() => preview() ?? s.project());
  const fps = (): number => project().fps || 30;
  const tc = (x: number): string => timecode(x, untrack(fps));
  const scroll = signal(0), scrollW = signal(0), headW = signal(0);
  const snapOn = signal(true);
  effect(() => snapOn.set(props.snap !== false));
  const guide = signal<SnapTarget | null>(null);
  const active = signal<string | null>(null);
  const renaming = signal<string | null>(null);
  const said = signal("");
  let ready = false, dragging = false;
  let root: HTMLElement | null = null, scroller: HTMLElement | null = null, body: HTMLElement | null = null, over: HTMLElement | null = null;
  const rtl = (): boolean => !!root && isRtl(root);
  const dir = (): number => (rtl() ? -1 : 1);

  const time = (): number => (tp ? tp.time() : s.playhead());
  const playing = (): boolean => !!tp?.playing();
  const zoomNow = (): number => clampZoom(zoom(), props.minZoom ?? 2, props.maxZoom ?? 4000);
  const layout = computed(() => trackLayout(project().tracks, val(props.trackHeight) ?? 56));
  const rowOf = computed(() => new Map(layout().rows.map((r) => [r.id, r] as const)));
  const showHeaders = (): boolean => val(props.headers) !== false;
  const width = (): number => Math.max(0, scrollW() - (showHeaders() ? headW() : 0)) || 1200;
  const span = computed(() => Math.max(project().clips.reduce((d, c) => Math.max(d, clipEnd(c)), 0) * 1.15 + 5, (width() - 1) / zoomNow(), s.duration() + 5));
  const range = computed(() => visibleRange(scroll(), width(), zoomNow()), { equals: (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] });
  // own lanes (renderLane), drawn again only when their track changes
  let laneCache = new Map<string, { track: Track; node: Node | null }>();
  const lanes = computed(() => {
    const next = new Map<string, { track: Track; node: Node | null }>();
    if (props.renderLane) for (const tk of project().tracks) {
      const was = laneCache.get(tk.id);
      next.set(tk.id, was && was.track === tk ? was : { track: tk, node: untrack(() => props.renderLane!(tk, api)) });
    }
    laneCache = next;
    return next;
  });
  const custom = computed(() => new Set([...lanes()].filter(([, v]) => v.node).map(([k]) => k)));
  const visible = computed(() => { const [a, b] = range(); const c = custom(); return clipsInRange(project().clips, a, b).filter((x) => !c.has(x.track)); });
  // clips seen before (a clip pops in only when it is new to the project, not when it scrolls into view)
  const seen = new Set(untrack(s.project).clips.map((c) => c.id));
  effect(() => { const ids = s.project().clips.map((c) => c.id); queueMicrotask(() => { for (const x of ids) seen.add(x); }); });
  const ph = signal(0);
  const trackOf = (tid: string): Track | undefined => untrack(project).tracks.find((x) => x.id === tid);
  const cellId = (cid: string): string => `${id}-c-${cid}`;
  const headId = (tid: string): string => `${id}-h-${tid}`;

  // ------------------------------------------------------------------ motions
  const DEFAULT: Record<"move" | "add" | "split" | "snap", Exclude<TimelineMotion, false>> = {
    move: (el, o) => play(el, [{ transform: `translate(${o.dx ?? 0}px, ${o.dy ?? 0}px)` }, { transform: "none" }], { duration: 280, easing: "expo" }),
    add: (el) => play(el, [{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "back" }),
    split: (el) => play(el, [{ opacity: 0, transform: "scaleY(.2)" }, { opacity: 1, transform: "scaleY(1)", offset: 0.3 }, { opacity: 0, transform: "scaleY(1)" }], { duration: 420, easing: "out", fill: "forwards" }),
    snap: (el) => play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "out" }),
  };
  const motionOf = (name: keyof typeof DEFAULT): Exclude<TimelineMotion, false> | null => {
    if (still(props.motion)) return null;
    const own = props.motions?.[name];
    return own === false ? null : own ?? DEFAULT[name];
  };

  // ------------------------------------------------------------------ edits (always through studio.do)
  let lastOp: StudioOp | null = null;
  onCleanup(s.onOp((o) => { lastOp = o; }));
  const announce = (kind: Said, detail: string): void => {
    const own = L().announce?.(kind, detail);
    const text = own ?? ({
      split: t`Split clip at ${detail}`, move: t`Moved to ${detail}`, trim: t`Trimmed to ${detail}`, roll: t`Rolled the cut to ${detail}`, slip: t`Slipped clip by ${detail}`,
      slide: t`Slid clip to ${detail}`, remove: t`Removed ${detail}`, ripple: t`Removed ${detail} and closed the gap`, marker: t`Marker added at ${detail}`,
      markerMove: t`Marker moved to ${detail}`, rename: t`Marker renamed to ${detail}`, fade: t`Fade ${detail}`, duplicate: t`Duplicated ${detail}`,
      nudge: t`Nudged to ${detail}`, undo: t`Undone`, redo: t`Redone`,
    } as Record<Said, string>)[kind];
    said.set(""); queueMicrotask(() => said.set(text));
  };
  const run = (op: string, args: unknown[], kind?: Said, detail = ""): boolean => {
    lastOp = null;
    const before = untrack(s.project);
    s.do(op, ...args);
    const done = lastOp as StudioOp | null;
    if (!done || untrack(s.project) === before) return false;
    props.onEdit?.(done);
    if (kind) announce(kind, detail);
    return true;
  };
  const selectClips = (ids: readonly string[] | null, add?: boolean): void => {
    s.select(ids, add);
    const sel = untrack(s.selection);
    active.set(sel[sel.length - 1] ?? null);
    props.onSelect?.(sel);
  };
  const seek = (x: number): void => {
    const v = Math.max(0, x);
    tp?.seek(v);
    s.setPlayhead(tp ? untrack(tp.time) : v);
    paint();
    props.onSeek?.(v);
  };
  const setZoom = (z: number, anchor?: number): void => {
    const from = untrack(zoomNow), to = clampZoom(z, props.minZoom ?? 2, props.maxZoom ?? 4000);
    if (Math.abs(to - from) < 1e-9) return;
    const a = anchor ?? (untrack(time) * from - untrack(scroll));
    const next = zoomAround(from, to, untrack(scroll), clamp(a, 0, untrack(width)));
    writeZoom(to);
    props.onZoom?.(to);
    if (scroller) { scroller.scrollLeft = next * dir(); scroll.set(next); }
  };
  const setTool = (x: TimelineTool): void => { if (x !== untrack(tool)) { writeTool(x); props.onToolChange?.(x); } };
  const scrollTo = (x: number): void => {
    const px = Math.max(0, x * untrack(zoomNow) - untrack(width) * 0.2);
    scroll.set(px);
    if (scroller) scroller.scrollLeft = px * dir();
  };
  const reveal = (c: Clip): void => {
    const z = untrack(zoomNow), a = c.start * z, b = clipEnd(c) * z, sc = untrack(scroll), w = untrack(width);
    if (b < sc || a > sc + w) scrollTo(c.start);
  };
  const api: TimelineApi = {
    playhead: time, selection: s.selection, zoom: zoomNow, setZoom: (z) => setZoom(z), seek, selectClips, scrollTo, tool, setTool,
    timeAt: (x) => timeAt(x), trackAt: (y) => trackAt(y),
    get root() { return root; },
  };

  // ------------------------------------------------------------------ playhead (engine write phase) and follow
  const paint = (): void => {
    if (!over) return;
    const x = untrack(time);
    setStyle(over, { "--m-mtl-ph": String(x) });
    ph.set(x);
    if (untrack(playing) && props.follow !== false && scroller) {
      const next = followScroll(x * untrack(zoomNow), untrack(scroll), untrack(width));
      if (next != null) { scroller.scrollLeft = next * dir(); scroll.set(next); }
    }
  };
  effect(() => {
    if (playing()) { const stop = onFrame(paint, { phase: "write" }); onCleanup(stop); return; }
    time(); zoomNow();
    untrack(paint);
  });
  // reverse shuttle stops at the start
  if (tp) effect(() => { if (tp.time() < 0) untrack(() => { tp.pause(); tp.setRate(1); tp.seek(0); }); });

  // ------------------------------------------------------------------ pointer: time and rows under it
  const timeAt = (clientX: number): number => {
    if (!body) return 0;
    const r = body.getBoundingClientRect();
    return Math.max(0, (rtl() ? r.right - clientX : clientX - r.left) / untrack(zoomNow));
  };
  const trackAt = (clientY: number): Track | null => {
    if (!body) return null;
    const y = clientY - body.getBoundingClientRect().top, { rows, total } = untrack(layout);
    return y < 0 || y >= total ? null : trackOf(rows[rowAt(rows, y)]!.id) ?? null;
  };
  const targetsFor = (exclude: readonly string[]): SnapTarget[] => snapTargets(untrack(s.project), {
    playhead: untrack(time), exclude, beats: !!untrack(s.project).bpm, grid: gridStep(untrack(zoomNow), untrack(fps)), to: untrack(span),
  });
  const threshold = (): number => (props.snapThreshold ?? 8) / untrack(zoomNow);
  const showGuide = (g: SnapTarget | null): void => {
    const was = untrack(guide);
    guide.set(g);
    if (g && (!was || was.time !== g.time)) queueMicrotask(() => { const el = over?.querySelector<HTMLElement>(".m-mtl-snap"); const m = motionOf("snap"); if (el && m) m(el, {}); });
  };

  // a drag previews its operation on the project as it was at the press; the release commits it once
  const drag = (e: PointerEvent, make: (dt: number, ev: PointerEvent, dy: number) => Drag, onClick?: () => void): void => {
    const base = untrack(s.project);
    let last: Drag = null;
    dragging = true;
    pointerDrag(e, {
      scroll: scroller,
      onMove: (p) => {
        last = make(p.di / untrack(zoomNow), (p.event ?? e), p.dy);
        preview.set(last ? applyOp(base, { op: last.op, args: last.args }) : null);
      },
      onEnd: (_p, cancelled) => {
        preview.set(null); showGuide(null); dragging = false;
        if (!cancelled && last) run(last.op, last.args, last.said, last.detail);
      },
      onClick: () => { dragging = false; onClick?.(); },
    });
  };
  const snapped = (x: number, ev: PointerEvent, exclude: readonly string[]): number => {
    if (!untrack(snapOn) || ev.ctrlKey || ev.metaKey) { showGuide(null); return Math.round(x * untrack(fps)) / untrack(fps); }
    const hit = snapTo(x, targetsFor(exclude), threshold());
    showGuide(hit);
    return hit ? hit.time : Math.round(x * untrack(fps)) / untrack(fps);
  };

  const onLanesDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    body?.focus({ preventScroll: true });
    const tl = untrack(tool);
    if (tl === "hand") {
      const sl = scroller ? scroller.scrollLeft : 0;
      pointerDrag(e, { onMove: (p) => { if (scroller) { scroller.scrollLeft = sl - p.dx; scroll.set(Math.abs(scroller.scrollLeft)); } } });
      return;
    }
    const target = e.target as Element;
    const el = target.closest<HTMLElement>(".m-mtl-clip");
    const add = e.shiftKey || e.metaKey || e.ctrlKey;
    if (!el) { if (!add) selectClips(null); return; }
    const cid = el.getAttribute("data-id")!;
    const p0 = untrack(s.project), c = clipById(p0, cid);
    if (!c) return;
    const t0 = timeAt(e.clientX);
    if (tl === "blade") {
      if (trackOf(c.track)?.locked) return;
      const at = snapped(t0, e, []);
      showGuide(null);
      if (run("split", [cid, at], "split", tc(at))) flash(at, c.track);
      return;
    }
    const sel = untrack(s.selection);
    if (add) selectClips(sel.includes(cid) ? sel.filter((x) => x !== cid) : [...sel, cid]);
    else if (!sel.includes(cid)) selectClips([cid]);
    else active.set(cid);
    if (trackOf(c.track)?.locked) return;
    const edge = target.closest("[data-edge]")?.getAttribute("data-edge") as "start" | "end" | null;
    const fade = target.closest("[data-fade]")?.getAttribute("data-fade") as "in" | "out" | null;
    const len = clipLength(c);
    if (fade) {
      const f0 = (fade === "in" ? c.fadeIn : c.fadeOut)?.length ?? 0, other = (fade === "in" ? c.fadeOut : c.fadeIn)?.length ?? 0;
      const curve = props.fadeCurve ?? (fade === "in" ? c.fadeIn : c.fadeOut)?.curve ?? "equal-power";
      drag(e, (dt) => {
        const v = Math.round(clamp(f0 + (fade === "in" ? dt : -dt), 0, len - other) * 100) / 100;
        return { op: "updateClip", args: [cid, { [fade === "in" ? "fadeIn" : "fadeOut"]: v > 0 ? { length: v, curve } : undefined }], said: "fade", detail: `${v.toFixed(2)} s` };
      });
      return;
    }
    if (edge) {
      const at0 = edge === "start" ? c.start : clipEnd(c);
      const list = trackClips(p0, c.track), i = list.findIndex((x) => x.id === cid);
      const nb = edge === "end" ? list[i + 1] : list[i - 1];
      const touching = nb && Math.abs((edge === "end" ? nb.start : clipEnd(nb)) - at0) < EPS ? nb : null;
      drag(e, (dt, ev) => {
        const at = snapped(at0 + dt, ev, touching ? [cid, touching.id] : [cid]);
        if (untrack(tool) === "roll" && touching) return { op: "roll", args: edge === "end" ? [cid, touching.id, at] : [touching.id, cid, at], said: "roll", detail: tc(at) };
        return { op: "trim", args: [cid, edge, at, { ripple: ev.shiftKey }], said: "trim", detail: tc(at) };
      });
      return;
    }
    if (tl === "slip") { drag(e, (dt) => ({ op: "slip", args: [cid, -Math.round(dt * untrack(fps)) / untrack(fps)], said: "slip", detail: tc(Math.abs(dt)) })); return; }
    const ids = untrack(s.selection).includes(cid) ? [...untrack(s.selection)] : [cid];
    const moving = ids.map((x) => clipById(p0, x)).filter((x): x is Clip => !!x);
    const a = Math.min(...moving.map((x) => x.start)), b = Math.max(...moving.map((x) => clipEnd(x)));
    const y0 = e.clientY - body!.getBoundingClientRect().top;
    const kind = trackOf(c.track)?.kind;
    const oneTrack = moving.every((x) => x.track === c.track);
    drag(e, (dt, ev, dy) => {
      let d = dt;
      const free = !untrack(snapOn) || ev.ctrlKey || ev.metaKey;
      if (free) showGuide(null);
      else { const hit = snapSpan(a + d, b + d, targetsFor(ids), threshold()); d += hit.shift; showGuide(hit.target); }
      d = Math.round(Math.max(-a, d) * untrack(fps)) / untrack(fps);
      if (tl === "slide") return { op: "slide", args: [cid, d], said: "slide", detail: tc(c.start + d) };
      const rows = untrack(layout).rows, row = rows[rowAt(rows, y0 + dy)];
      const to = row && oneTrack && row.id !== c.track && trackOf(row.id)?.kind === kind && !trackOf(row.id)?.locked ? row.id : undefined;
      return { op: "move", args: [ids, d, { track: to, mode: ev.altKey ? "insert" : "overwrite" }], said: "move", detail: tc(c.start + d) };
    });
  };

  // blade flash at a split
  const flash = (at: number, tid: string): void => {
    const m = motionOf("split"), row = untrack(rowOf).get(tid);
    if (!m || !over || !row) return;
    const el = h("div", { class: "m-mtl-flash", "aria-hidden": "true", style: { "--m-mtl-t": String(at), "--m-mtl-y": `${row.top}px`, "--m-mtl-h": `${row.height}px` } }) as HTMLElement;
    over.append(el);
    const r = m(el, {});
    void (r ? r.finished : Promise.resolve()).then(() => el.remove(), () => el.remove());
  };

  // ------------------------------------------------------------------ clips
  const clipContent = (c: Clip, tk: Track | undefined, selected: () => boolean): unknown => {
    if (tk && props.renderClip) { const own = props.renderClip(c, tk, { zoom: zoomNow, selected, api }); if (own) return own; }
    const kind = tk?.kind ?? "video";
    const name = c.name ?? c.text ?? (c.src ? c.src.split(/[\\/]/).pop() : undefined) ?? kind;
    const len = clipLength(c);
    let inner: unknown = null;
    const peaks = c.ext?.["peaks"] as readonly number[] | Float32Array | undefined;
    if (kind === "audio" && peaks && peaks.length) {
      const total = c.sourceDuration ?? c.out, n = peaks.length;
      const a = Math.max(0, Math.floor((c.in / total) * n)), b = Math.min(n, Math.ceil((c.out / total) * n));
      inner = h(Waveform, { class: "m-mtl-wave", peaks: Array.from(peaks).slice(a, Math.max(a + 1, b)), align: "mirror", barWidth: 2, gap: 1, motion: false, label: name });
    } else if (kind === "video") {
      const pics = props.thumbnails?.(c) ?? [];
      inner = pics.length ? h("div", { class: "m-mtl-film" }, pics.map((src) => h(Picture, { src, alt: "", fit: "cover", class: "m-mtl-frame" }))) : h("div", { class: "m-mtl-sheen" });
    } else if (kind === "text") inner = h("div", { class: "m-mtl-text" }, c.text ?? "");
    return [inner, h("div", { class: "m-mtl-label" }, h("span", { class: "m-mtl-name" }, name), h("span", { class: "m-mtl-dur" }, timecode(len, untrack(fps))))];
  };
  const fadeShape = (side: "in" | "out", curve: FadeCurve): Element => {
    const g = fadeCurve(curve, 17, side === "out");
    const pts = Array.from(g, (v, i) => `${(i / 16).toFixed(3)},${(1 - v).toFixed(3)}`).join(" ");
    return h("svg", { xmlns: "http://www.w3.org/2000/svg", class: cx("m-mtl-fadeshape", `is-${side}`), viewBox: "0 0 1 1", preserveAspectRatio: "none", "aria-hidden": "true" },
      h("polygon", { points: side === "in" ? `0,0 ${pts}` : `${pts} 1,0` }));
  };
  const clipEl = (item: Accessor<Clip>): Element => {
    const cid = untrack(item).id;
    const tk = (): Track | undefined => project().tracks.find((x) => x.id === item().track);
    const selected = (): boolean => s.selection().includes(cid);
    const color = (): string => tk()?.color ?? item().color ?? `cat-${((project().tracks.findIndex((x) => x.id === item().track) % 8) + 8) % 8 + 1}`;
    const look = computed(() => { const c = item(); return JSON.stringify([c.in, c.out, c.name, c.text, c.src, c.speed, tk()?.kind, c.ext === undefined ? 0 : c.ext]); });
    const content = (): unknown => { look(); return untrack(() => clipContent(item(), tk(), selected)); };
    const fades = (): unknown => {
      if (tk()?.kind !== "audio") return null;
      const c = item(), out: unknown[] = [];
      if (c.fadeIn) out.push(fadeShape("in", c.fadeIn.curve ?? "linear"));
      if (c.fadeOut) out.push(fadeShape("out", c.fadeOut.curve ?? "linear"));
      out.push(h("span", { class: "m-mtl-fade is-in", "data-fade": "in", "aria-hidden": "true" }), h("span", { class: "m-mtl-fade is-out", "data-fade": "out", "aria-hidden": "true" }));
      return out;
    };
    const el = h("div", {
      class: () => cx("m-mtl-clip", `is-${KNOWN.has(tk()?.kind ?? "") ? tk()!.kind : "other"}`, selected() && "is-selected", active() === cid && "is-active", tk()?.locked && "is-locked", (item().muted || tk()?.muted) && "is-muted"),
      id: cellId(cid), role: "gridcell", "data-id": cid, "data-m-color": color, "aria-selected": () => String(selected()), "aria-readonly": () => (tk()?.locked ? "true" : null),
      "aria-label": () => { const c = item(); return L().clip?.(c, tk()) ?? t`${c.name ?? c.text ?? tk()?.name ?? tk()?.kind ?? ""}, ${tc(c.start)} to ${tc(clipEnd(c))}`; },
      style: () => {
        const c = item(), row = rowOf().get(c.track);
        return { "--m-mtl-s": String(c.start), "--m-mtl-l": String(clipLength(c)), "--m-mtl-y": `${row?.top ?? 0}px`, "--m-mtl-h": `${row?.height ?? 56}px`,
          "--m-mtl-fi": String(c.fadeIn?.length ?? 0), "--m-mtl-fo": String(c.fadeOut?.length ?? 0) };
      },
    },
    h("div", { class: "m-mtl-body" }, content),
    () => { const b = props.clipBadges?.(item()); return b ? h("div", { class: "m-mtl-badges" }, b) : null; },
    fades,
    h("span", { class: "m-mtl-edge is-start", "data-edge": "start", "aria-hidden": "true" }),
    h("span", { class: "m-mtl-edge is-end", "data-edge": "end", "aria-hidden": "true" })) as HTMLElement;
    // FLIP: after a committed edit the clip glides from where it was (no layout read: the delta is model × zoom)
    let prev = { s: untrack(item).start, y: untrack(rowOf).get(untrack(item).track)?.top ?? 0 };
    effect(() => {
      const c = item(), y = rowOf().get(c.track)?.top ?? 0, z = zoomNow();
      const was = prev;
      prev = { s: c.start, y };
      if (dragging || preview.peek() || (Math.abs(was.s - c.start) < EPS && was.y === y)) return;
      const m = motionOf("move");
      if (m) untrack(() => m(el, { dx: (was.s - c.start) * z * dir(), dy: was.y - y }));
    });
    if (ready && !seen.has(cid)) { seen.add(cid); const m = motionOf("add"); if (m) queueMicrotask(() => m(el, {})); }
    return el;
  };

  // ------------------------------------------------------------------ track headers and lanes
  const kindIcon = (k: string): Element => glyph(KIND_ICON[k] ?? rowsIcon);
  const header = (item: Accessor<Track>): Element => {
    const tid = untrack(item).id;
    const tk = (): Track => item();
    const toggle = (key: "muted" | "solo" | "locked" | "hidden" | "armed", label: () => string, on: typeof film, off?: typeof film): unknown => h(IconButton, {
      size: "xs", class: `m-mtl-toggle is-${key}`, label, pressed: () => !!tk()[key],
      icon: () => glyph(off && tk()[key] ? off : on),
      onClick: () => run("updateTrack", [tid, { [key]: !untrack(tk)[key] }]),
    });
    return h("div", {
      class: () => cx("m-mtl-head", tk().muted && "is-muted", tk().hidden && "is-hidden", tk().locked && "is-locked"), id: headId(tid), role: "rowheader",
      "data-m-color": () => tk().color ?? `cat-${(project().tracks.findIndex((x) => x.id === tid) % 8) + 1}`, style: () => ({ "--m-mtl-h": `${rowOf().get(tid)?.height ?? 56}px` }),
    },
    h("span", { class: "m-mtl-swatch", "aria-hidden": "true" }),
    h("span", { class: "m-mtl-kind", "aria-hidden": "true" }, () => kindIcon(tk().kind)),
    h("span", { class: "m-mtl-track-name" }, () => L().track?.(tk()) ?? tk().name ?? tk().kind),
    h("div", { class: "m-mtl-toggles" },
      toggle("muted", () => L().mute ?? t`Mute`, I.volume, I.volumeOff),
      toggle("solo", () => L().solo ?? t`Solo`, headphones),
      toggle("locked", () => L().lock ?? t`Lock`, lock),
      toggle("hidden", () => L().hide ?? t`Hide`, eye, eyeOff),
      () => (tk().kind === "audio" ? untrack(() => toggle("armed", () => L().arm ?? t`Record arm`, I.record)) : null),
      () => untrack(() => props.trackHeader?.(tk(), api) ?? null)));
  };
  const lane = (item: Accessor<Track>): Element => {
    const tid = untrack(item).id;
    return h("div", {
      class: () => cx("m-mtl-lane", !KNOWN.has(item().kind) && "is-other", item().hidden && "is-hidden"), role: "row",
      "aria-label": () => item().name ?? item().kind,
      "aria-owns": () => [!showHeaders() ? null : headId(tid), ...visible().filter((c) => c.track === tid).map((c) => cellId(c.id))].filter(Boolean).join(" ") || null,
      style: () => ({ "--m-mtl-h": `${rowOf().get(tid)?.height ?? 56}px` }),
    }, () => lanes().get(tid)?.node ?? null);
  };

  // ------------------------------------------------------------------ ruler and markers
  const rulerTicks = (): TimeTick[] => {
    const z = zoomNow(), { major, minor } = rulerSteps(z), [a, b] = range(), end = Math.min(b, span()), out: TimeTick[] = [];
    const frames = major < 1;
    for (let i = Math.max(0, Math.floor(a / minor)); i * minor <= end + 1e-9 && out.length < 4000; i++) {
      const at = i * minor, isMajor = Math.abs(at / major - Math.round(at / major)) < 1e-6;
      out.push({ at: at * 1000, major: isMajor, label: isMajor ? rulerLabel(at, fps(), frames) : null });
    }
    return out;
  };
  const markerEls = new Map<string, HTMLElement>();
  const markerEl = (item: Accessor<Project["markers"][number]>): Element => {
    const mid = untrack(item).id;
    const isSpan = (): boolean => item().kind === "chapter" || (item().duration ?? 0) > 0;
    const el = h("button", {
      type: "button", class: () => cx("m-mtl-marker", isSpan() && "is-chapter", item().kind === "beat" && "is-beat"), "data-m-color": () => item().color ?? (isSpan() ? "brand-purple" : "brand-gold"),
      "aria-label": () => `${item().label ?? (isSpan() ? t`Chapter` : t`Marker`)}, ${tc(item().time)}`,
      style: () => ({ "--m-mtl-s": String(item().time), "--m-mtl-l": String(item().duration ?? 0) }),
      onPointerDown: (e: PointerEvent) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        const t0 = untrack(item).time;
        drag(e, (dt, ev) => { const at = snapped(Math.max(0, t0 + dt), ev, []); return { op: "updateMarker", args: [mid, { time: at }], said: "markerMove", detail: tc(at) }; }, () => seek(untrack(item).time));
      },
      onDblClick: () => renaming.set(mid),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); renaming.set(mid); }
        else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); e.stopPropagation(); run("removeMarker", [mid]); }
      },
    }, h("span", { class: "m-mtl-marker-label" }, () => item().label ?? "")) as HTMLElement;
    markerEls.set(mid, el);
    onCleanup(() => markerEls.delete(mid));
    return el;
  };
  const renamer = h(PopoverPanel, {
    anchor: () => markerEls.get(renaming() ?? "") ?? null, open: live(() => renaming() != null), setOpen: (v: boolean) => { if (!v) renaming.set(null); },
    label: live(() => L().rename ?? t`Rename marker`), placement: "bottom-start", children: (close: () => void) => {
      const m = untrack(project).markers.find((x) => x.id === untrack(renaming));
      let text = m?.label ?? "";
      return h(TextInput, {
        value: text, "aria-label": L().rename ?? t`Rename marker`, class: "m-mtl-rename", onChange: (v: string) => { text = v; },
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== "Enter" || !m) return;
          e.preventDefault();
          run("updateMarker", [m.id, { label: text }], "rename", text);
          close();
        },
      });
    },
  });

  // ------------------------------------------------------------------ keyboard
  const keyOf = (a: TimelineAction): string | false => { const k = props.keymap?.[a]; return k === undefined ? TIMELINE_KEYS[a] : k; };
  const clipNear = (list: readonly Clip[], at: number): Clip | undefined => list.slice().sort((x, y) => Math.abs(x.start - at) - Math.abs(y.start - at))[0];
  const pick = (c: Clip | undefined): void => { if (c) { selectClips([c.id]); reveal(c); } };
  const shuttle = (way: 1 | -1 | 0): void => {
    if (!tp) return;
    if (!way) { tp.pause(); tp.setRate(1); return; }
    const r = untrack(tp.rate), on = untrack(tp.playing);
    tp.setRate(on && Math.sign(r) === way ? clamp(r * 2, -8, 8) : way);
    if (!on) tp.play();
  };
  const nudge = (frames: number): void => {
    const ids = untrack(s.selection);
    if (!ids.length) return;
    const c = clipById(untrack(s.project), ids[0]!);
    if (run("move", [ids, frames / untrack(fps), { mode: "overwrite" }]) && c) announce("nudge", tc(clipById(untrack(s.project), c.id)?.start ?? 0));
  };
  const removeSel = (ripple: boolean): void => {
    const ids = untrack(s.selection);
    if (ids.length) run("remove", [ids, { ripple }], ripple ? "ripple" : "remove", ids.length === 1 ? t`1 clip` : t`${ids.length} clips`);
  };
  const splitHere = (): void => {
    const at = untrack(time), p = untrack(s.project), ids = untrack(s.selection);
    const under = p.clips.filter((c) => (!ids.length || ids.includes(c.id)) && c.start < at - EPS && clipEnd(c) > at + EPS && !trackOf(c.track)?.locked);
    if (!under.length) return;
    s.group("split", () => { for (const c of under) run("split", [c.id, at]); });
    announce("split", tc(at));
    for (const c of under) flash(at, c.track);
  };
  const actions: Record<TimelineAction, () => void> = {
    toolSelect: () => setTool("select"), toolBlade: () => setTool("blade"), toolRoll: () => setTool("roll"), toolSlip: () => setTool("slip"), toolSlide: () => setTool("slide"), toolHand: () => setTool("hand"),
    split: splitHere,
    marker: () => { const at = untrack(time); run("addMarker", [{ time: at, label: t`Marker ${untrack(project).markers.length + 1}` }], "marker", tc(at)); },
    remove: () => removeSel(false), rippleRemove: () => removeSel(true),
    undo: () => { void s.undo().then((ok) => { if (ok) announce("undo", ""); }); },
    redo: () => { void s.redo().then((ok) => { if (ok) announce("redo", ""); }); },
    duplicate: () => {
      const p = untrack(s.project), list = untrack(s.selection).map((x) => clipById(p, x)).filter((x): x is Clip => !!x);
      if (!list.length) return;
      s.group("duplicate", () => { for (const c of list) { const { id: _drop, ...rest } = c; run("addClip", [{ ...rest, start: clipEnd(c), link: undefined }, "overwrite"]); } });
      announce("duplicate", list.length === 1 ? t`1 clip` : t`${list.length} clips`);
    },
    playPause: () => tp?.toggle(), shuttleBack: () => shuttle(-1), shuttleStop: () => shuttle(0), shuttleForward: () => shuttle(1),
    zoomIn: () => setZoom(untrack(zoomNow) * 1.25), zoomOut: () => setZoom(untrack(zoomNow) / 1.25),
    zoomFit: () => { setZoom(fitZoom(Math.max(1, untrack(s.duration)), untrack(width), { min: props.minZoom, max: props.maxZoom })); scrollTo(0); },
    start: () => { seek(0); scrollTo(0); }, end: () => { const d = untrack(s.duration); seek(d); scrollTo(d); },
    prev: () => step(-1), next: () => step(1), up: () => row(-1), down: () => row(1),
    nudgeBack: () => nudge(-1), nudgeForward: () => nudge(1), nudgeBackMore: () => nudge(-10), nudgeForwardMore: () => nudge(10),
    deselect: () => selectClips(null),
  };
  const current = (): Clip | undefined => { const a = untrack(active) ?? untrack(s.selection)[0]; return a ? clipById(untrack(project), a) : undefined; };
  function step(way: 1 | -1): void {
    const c = current(), p = untrack(project);
    if (!c) { pick(clipNear(p.clips.filter((x) => x.track === p.tracks[0]?.id), untrack(time)) ?? p.clips[0]); return; }
    const list = trackClips(p, c.track), i = list.findIndex((x) => x.id === c.id);
    pick(list[i + way]);
  }
  function row(way: 1 | -1): void {
    const c = current(), p = untrack(project);
    const ti = c ? p.tracks.findIndex((x) => x.id === c.track) : -1;
    for (let i = ti + way; i >= 0 && i < p.tracks.length; i += way) {
      const list = trackClips(p, p.tracks[i]!.id);
      if (list.length) { pick(clipNear(list, c ? c.start : untrack(time))); return; }
    }
  }
  const NAV = new Set<TimelineAction>(["playPause", "prev", "next", "up", "down", "start", "end"]);
  const onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as Element;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    const own = target === body;
    const key = rtl() && e.key === "ArrowLeft" ? "ArrowRight" : rtl() && e.key === "ArrowRight" ? "ArrowLeft" : e.key;
    for (const a of Object.keys(TIMELINE_KEYS) as TimelineAction[]) {
      const combo = keyOf(a);
      if (!combo || !keyMatches(e, combo, key)) continue;
      if (NAV.has(a) && !own && target.closest("button, [role=slider], [role=radio], a")) return;
      e.preventDefault();
      actions[a]();
      return;
    }
  };

  // ------------------------------------------------------------------ toolbar
  const slot = (x: Slot): unknown => (typeof x === "function" ? (x as (api: TimelineApi) => unknown)(api) : x);
  const TOOL_ICON: Record<TimelineTool, typeof film> = { select: I.pointer, blade: I.scissors, roll: I.roll, slip: I.slip, slide: I.slide, hand: I.hand };
  const toolName = (x: TimelineTool): string => (L()[x] ?? { select: t`Select`, blade: t`Blade`, roll: t`Roll`, slip: t`Slip`, slide: t`Slide`, hand: t`Hand` }[x]);
  const toolKey = (x: TimelineTool): string => { const k = keyOf(`tool${x[0]!.toUpperCase()}${x.slice(1)}` as TimelineAction); return k ? ` (${k.split("|")[0]!.toUpperCase()})` : ""; };
  const toolbar = (): unknown => props.toolbar === false ? null : h(Toolbar, {
    class: "m-mtl-toolbar", label: () => L().toolbar ?? t`Timeline tools`,
    end: [h("span", { class: "m-mtl-tc", "aria-hidden": "true" }, () => timecode(time(), fps())), untrack(() => slot(props.toolbarEnd))],
  },
  untrack(() => slot(props.toolbarStart)),
  h(Segmented<TimelineTool>, {
    class: "m-mtl-tools", size: "sm" as const, "aria-label": L().tools ?? t`Tool`, value: live(() => tool()), onChange: (v: TimelineTool | null) => { if (v) setTool(v); },
    options: live(() => TOOLS.map((x) => ({ value: x, label: "", icon: glyph(TOOL_ICON[x]), title: toolName(x) + toolKey(x) }))),
  }),
  h(IconButton, { class: "m-mtl-magnet", size: "sm", icon: glyph(I.magnet), label: () => L().snap ?? t`Snapping`, pressed: snapOn, onClick: () => snapOn.set(!untrack(snapOn)) }),
  h(IconButton, { class: "m-mtl-zoom-out", size: "sm", icon: glyph(I.zoomOut), label: () => L().zoomOut ?? t`Zoom out`, onClick: actions.zoomOut }),
  h(IconButton, { class: "m-mtl-zoom-in", size: "sm", icon: glyph(I.zoomIn), label: () => L().zoomIn ?? t`Zoom in`, onClick: actions.zoomIn }),
  h(IconButton, { class: "m-mtl-fit", size: "sm", icon: glyph(I.fit), label: () => L().zoomFit ?? t`Zoom to fit`, onClick: actions.zoomFit }));

  // ------------------------------------------------------------------ layout
  const top = (props.ruler === false && props.markers === false) ? null : h("div", { class: "m-mtl-top" },
    h("div", { class: "m-mtl-corner", "aria-hidden": "true" }),
    h("div", { class: "m-mtl-top-lane" },
      props.ruler === false ? null : h(TimeRuler, {
        class: "m-mtl-ruler", headClass: "m-mtl-rhead", duration: () => span() * 1000, value: () => ph() * 1000, ticks: rulerTicks,
        valueText: (ms: number) => tc(ms / 1000), keyStep: 1000 / 30, onSeekStart: () => tp?.pause(), onSeek: (ms: number) => seek(ms / 1000),
        snap: (ms: number) => Math.round((ms / 1000) * untrack(fps)) * (1000 / untrack(fps)),
        labels: live(() => ({ ruler: L().ruler ?? t`Time ruler`, playhead: L().playhead ?? t`Playhead` })),
      }),
      props.markers === false ? null : h("div", { class: "m-mtl-markers", role: "group", "aria-label": () => L().markers ?? t`Markers` },
        h(For, { each: () => project().markers, key: "id", children: markerEl }))));
  body = h("div", {
    class: "m-mtl-grid", role: "grid", tabindex: "0", "aria-multiselectable": "true", "aria-label": () => L().timeline ?? t`Timeline`,
    "aria-rowcount": () => String(project().tracks.length), "aria-activedescendant": () => { const a = active(); return a && visible().some((c) => c.id === a) ? cellId(a) : null; },
    style: () => ({ "--m-mtl-rows": `${layout().total}px` }),
    onPointerDown: onLanesDown,
    onDblClick: (e: MouseEvent) => { const cid = (e.target as Element).closest(".m-mtl-clip")?.getAttribute("data-id"); const c = cid ? clipById(untrack(project), cid) : undefined; if (c) props.onClipDoubleClick?.(c); },
  },
  h(For, { each: () => project().tracks, key: "id", children: lane }),
  h("div", { class: "m-mtl-clips" }, h(For, { each: visible, key: "id", children: clipEl }))) as HTMLElement;
  over = h("div", { class: "m-mtl-over", "aria-hidden": "true" },
    props.playhead === false ? null : h("div", { class: "m-mtl-playline" }),
    () => { const g = guide(); return g ? h("div", { class: cx("m-mtl-snap", `is-${g.kind}`), style: { "--m-mtl-t": String(g.time) } }, h("span", { class: "m-mtl-snap-label" }, L().snapKind?.(g.kind) ?? ({ clip: t`Clip edge`, playhead: t`Playhead`, marker: t`Marker`, beat: t`Beat`, grid: t`Grid`, zero: t`Start` } as Record<string, string>)[g.kind] ?? g.kind)) : null; }) as HTMLElement;
  // the headers column, built once (in the component's scope) and only attached while shown: headers may switch at a breakpoint
  const headsEl = h("div", { class: "m-mtl-heads", ref: (el: HTMLElement) => { observeSize(el, (sz) => headW.set(sz.width)); } }, h(For, { each: () => project().tracks, key: "id", children: header })) as HTMLElement;
  const heads = (): HTMLElement | null => (showHeaders() ? headsEl : null);
  scroller = h("div", {
    class: "m-mtl-scroll",
    onScroll: () => { if (scroller) scroll.set(Math.abs(scroller.scrollLeft)); },
    onWheel: (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !scroller) return;
      e.preventDefault();
      const r = scroller.getBoundingClientRect(), hw = untrack(showHeaders) ? untrack(headW) : 0;
      const a = rtl() ? r.right - hw - e.clientX : e.clientX - r.left - hw;
      setZoom(untrack(zoomNow) * Math.exp(-e.deltaY * 0.0015), a);
    },
  }, h("div", { class: "m-mtl-canvas" }, top, heads, h("div", { class: "m-mtl-stage" }, body, over))) as HTMLElement;
  observeSize(scroller, (sz) => scrollW.set(sz.width));

  root = h("div", {
    class: () => cx("m-mtl", `is-tool-${tool()}`, playing() && "is-playing", !showHeaders() && "is-headless", preview() && "is-dragging", val(props.class)),
    role: "group", "aria-label": () => L().timeline ?? t`Timeline`, id,
    style: () => ({ "--m-mtl-zoom": String(zoomNow()), "--m-mtl-span": String(span()) }),
    onKeyDown,
  }, toolbar, scroller, renamer, h("div", { class: "m-sr-only", "aria-live": "polite" }, said)) as HTMLElement;
  queueMicrotask(() => { ready = true; paint(); props.onReady?.(api); });
  return root;
}
