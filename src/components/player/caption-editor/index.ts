// CaptionEditor (march/player): a lyrics / caption editor. A zoomable timeline under the media (cue blocks you drag to
// move and whose edges you drag to retime, snapping to neighbours, the playhead and a beat grid; Alt frees it; word
// handles inside the selected cue for karaoke), a waveform underneath (a node or peaks), an editable list (start, end,
// text, speaker, reading speed, validation issues with one-click fixes), tap-to-sync (Space stamps the next line or
// word while it plays), split / merge / insert / delete, batch shift / scale / fps, find and replace, undo, export to
// any march/captions format, copy, and a speech-to-text hook. Files come from `src`, a drop, a paste or the picker.
import "./caption-editor.css";
import { signal, computed, effect, untrack, onCleanup, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, on, isRtl, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { locked, keepFocus } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { undoKeys, labelWithKey } from "../../../ui/key-label.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { undoHistory } from "../../../managers/undo/history.ts";
import { parseCaptions, writeCaptions, captionFormats, decodeText, validateCues, fixCues, type ValidateOptions, type CueIssue } from "../../../captions/index.ts";
import type { Cue, CueTrack } from "../../../captions/model.ts";
import { mediaPlayer } from "../../../av/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { download } from "../../../table/export.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { TimeRuler } from "../../data/time-ruler/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { Media } from "../../media/media/index.ts";
import { PlayButton } from "../play-button/index.ts";
import { TimeDisplay } from "../time-display/index.ts";
import { SpeedControl } from "../speed-control/index.ts";
import { Seekbar } from "../seekbar/index.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { redo as redoIcon } from "../../../icons/glyphs/redo.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { search } from "../../../icons/glyphs/search.ts";
import { upload } from "../../../icons/glyphs/upload.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { mic } from "../../../icons/glyphs/mic.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import * as M from "./model.ts";
import tr from "./tr.ts";

messages("tr", tr);

export * from "./model.ts";

/** Tap-to-sync mode: off, a line per tap, a word per tap. @tr Dokun-eşle kipi: kapalı, dokunuş başına satır ya da kelime. */
export type TapMode = false | "line" | "word";
/** What the speech-to-text hook gets: the media's URL, or the file dropped. @tr Yazıya dökme kancasının aldığı: medyanın adresi ya da bırakılan dosya. */
export interface TranscribeAudio { src?: string | undefined; blob?: Blob | undefined }
/** The editor's parts that can be turned off. @tr Kapatılabilen parçalar. */
export type CaptionEditorPart = "toolbar" | "transport" | "overview" | "timeline" | "waveform" | "list" | "status";

/** Own texts (each falls back to the built-in one). @tr Kendi metinleriniz (her biri yerleşik olana döner). */
export interface CaptionEditorLabels {
  editor?: string | undefined; toolbar?: string | undefined; playback?: string | undefined; timeline?: string | undefined; list?: string | undefined; playhead?: string | undefined;
  undo?: string | undefined; redo?: string | undefined; split?: string | undefined; merge?: string | undefined; insert?: string | undefined; remove?: string | undefined;
  edit?: string | undefined; tapLines?: string | undefined; tapWords?: string | undefined; tap?: string | undefined; tapStart?: string | undefined; tapDone?: string | undefined;
  retime?: string | undefined; find?: string | undefined; replace?: string | undefined; replaceAll?: string | undefined; matchCase?: string | undefined;
  shift?: string | undefined; shiftMs?: string | undefined; scale?: string | undefined; factor?: string | undefined; fixAll?: string | undefined; fix?: string | undefined;
  transcribe?: string | undefined; open?: string | undefined; export?: string | undefined; copy?: string | undefined; zoomIn?: string | undefined; zoomOut?: string | undefined;
  start?: string | undefined; end?: string | undefined; text?: string | undefined; speaker?: string | undefined; cps?: string | undefined; issues?: string | undefined;
  drop?: string | undefined; empty?: string | undefined;
}

export interface CaptionEditorProps {
  /** The track being edited; `bind:track` writes every change back. @tr Düzenlenen parça; `bind:track` her değişikliği geri yazar. */
  track?: MaybeFn<CueTrack | null | undefined>;
  /** Writes the track back (set by `bind:track`). @tr Parçayı geri yazar (`bind:track` bunu verir). */
  setTrack?: ((track: CueTrack) => void) | undefined;
  /** Called with the track after every change. @tr Her değişiklikten sonra parçayla çağrılır. */
  onChange?: Handler<[track: CueTrack]> | undefined;
  /** A caption or lyrics file to open (any march/captions format; charset and format detected). @tr Açılacak altyazı ya da söz dosyası (her march/captions biçimi; karakter kümesi ve biçim bulunur). */
  src?: MaybeFn<string | null | undefined>;
  /** The audio or video to caption (a URL). @tr Altyazılanacak ses ya da video (adres). */
  media?: MaybeFn<string | null | undefined>;
  /** A player to read and drive instead (march/av). @tr Bunun yerine okunacak ve sürülecek oynatıcı (march/av). */
  player?: MediaPlayer | undefined;
  /** Length in seconds when there is no media (default: the last cue's end + 5 s). @tr Medya yokken süre, saniye (varsayılan son ipucunun bitişi + 5 sn). */
  duration?: number | undefined;
  /** A waveform under the cues: a node, or `(widthPx) => node`. @tr İpuçlarının altında dalga biçimi: bir düğüm ya da `(genişlikPx) => düğüm`. */
  waveform?: unknown;
  /** Peaks (0–1) drawn as simple bars when no `waveform` is given (the editor never analyses audio itself). @tr `waveform` yoksa basit çubuk olarak çizilen tepeler (0–1); düzenleyici sesi kendisi çözümlemez. */
  peaks?: MaybeFn<readonly number[] | null | undefined>;
  /** Pixels per second of the timeline (default 100); `bind:zoom`. @tr Zaman çizelgesinin saniye başına pikseli (varsayılan 100); `bind:zoom`. */
  zoom?: MaybeFn<number | undefined>;
  /** Writes the zoom back (set by `bind:zoom`). @tr Yakınlaştırmayı geri yazar (`bind:zoom` bunu verir). */
  setZoom?: ((pxPerSecond: number) => void) | undefined;
  /** Drags snap to neighbours, the playhead and beats (default true; Alt frees one drag). @tr Sürüklemeler komşulara, imlece ve vuruşlara yapışır (varsayılan true; Alt bir sürüklemeyi serbest bırakır). */
  snap?: boolean | undefined;
  /** Beats per minute: a beat grid on the timeline that drags snap to. @tr Dakikadaki vuruş: zaman çizelgesinde sürüklemelerin yapıştığı vuruş ızgarası. */
  bpm?: MaybeFn<number | null | undefined>;
  /** Tap-to-sync mode: false (default), "line" or "word"; `bind:tap`. @tr Dokun-eşle kipi: false (varsayılan), "line" ya da "word"; `bind:tap`. */
  tap?: MaybeFn<TapMode | undefined>;
  /** Writes the tap mode back (set by `bind:tap`). @tr Dokun-eşle kipini geri yazar (`bind:tap` bunu verir). */
  setTap?: ((mode: TapMode) => void) | undefined;
  /** Rules for the inline checks (validateCues options), or false to hide them. @tr Satır içi denetim kuralları (validateCues seçenekleri) ya da gizlemek için false. */
  validate?: ValidateOptions | false | undefined;
  /** Formats offered by Export (default every format march/captions knows). @tr Dışa aktarmada sunulan biçimler (varsayılan march/captions'ın bildiği her biçim). */
  formats?: readonly string[] | undefined;
  /** Format the Copy button writes (default "srt"). @tr Kopyala düğmesinin yazdığı biçim (varsayılan "srt"). */
  copyFormat?: string | undefined;
  /** File name without extension for exports (default "captions"). @tr Dışa aktarılan dosyanın uzantısız adı (varsayılan "captions"). */
  filename?: string | undefined;
  /** Called with an export instead of the download. @tr İndirme yerine dışa aktarılanla çağrılır. */
  onExport?: Handler<[format: string, text: string]> | undefined;
  /** Speech-to-text hook (your service): the Transcribe button shows only when given. @tr Konuşmadan metne kancası (sizin hizmetiniz): Yazıya dök düğmesi yalnız verilince görünür. */
  transcribe?: ((audio: TranscribeAudio, opts: { lang: string }) => Promise<CueTrack>) | undefined;
  /** Language of the text (word splitting in word mode; default the track's, else "tr"). @tr Metnin dili (kelime kipinde bölme; varsayılan parçanınki, yoksa "tr"). */
  lang?: string | undefined;
  /** Parts to turn off: `{ waveform: false, overview: false }`, or a node to replace the status line. @tr Kapatılacak parçalar: `{ waveform: false, overview: false }`. */
  parts?: Partial<Record<CaptionEditorPart, boolean>> | undefined;
  /** Row flash on a stamp and the drop glow; false (or reduced motion) turns them off. @tr Damgada satır parlaması ve bırakma ışıltısı; false (ya da azaltılmış hareket) kapatır. */
  motion?: MaybeFn<boolean | undefined>;
  /** Show only: no edits (playback and export still work). @tr Yalnız göster: düzenleme yok (oynatma ve dışa aktarma çalışır). */
  readonly?: boolean | undefined;
  /** Disabled. @tr Devre dışı. */
  disabled?: boolean | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: CaptionEditorLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["track", "setTrack", "onChange", "src", "media", "player", "duration", "waveform", "peaks", "zoom", "setZoom", "snap", "bpm", "tap", "setTap", "validate", "formats",
  "copyFormat", "filename", "onExport", "transcribe", "lang", "parts", "motion", "readonly", "disabled", "labels", "class"];
const EMPTY: CueTrack = { cues: [] };
const EXT: Record<string, string> = { ssa: "ssa", dfxp: "dfxp", sami: "smi", microdvd: "sub", whisper: "json", "lyrics-json": "json", json: "json" };
const ACCEPT = ".srt,.vtt,.webvtt,.lrc,.ass,.ssa,.ttml,.dfxp,.xml,.sbv,.smi,.sami,.sub,.scc,.json,.txt,text/*";
const ZOOMS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
const NUDGE = 0.05;

/** Plain lines (no timing) as cues two seconds apart: paste a poem, then tap it in sync. @tr Zamansız satırları ikişer saniye arayla ipucu yapar. */
export function linesToTrack(text: string, lang?: string): CueTrack {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  return { ...(lang ? { lang } : {}), cues: lines.map((l, i) => ({ start: i * 2, end: i * 2 + 1.8, text: l })) };
}

/** A value from a prop that the editor also changes (own copy; follows the prop; writes back through `out`). */
function bound<T>(get: () => T | null | undefined, def: T, out: (v: T) => void): [Accessor<T>, (v: T) => void] {
  const s = signal<T>(untrack(get) ?? def);
  effect(() => { const v = get(); if (v != null && v !== untrack(s)) s.set(v); });
  return [s, (v: T) => { s.set(v); out(v); }];
}

/**
 * `<CaptionEditor bind:track={$track} media="/media/melody.wav" />`, `<CaptionEditor src="/talk.srt" player={player} peaks={peaks} tap="line" />`.
 * Keys (focus inside): Space play / pause (tap mode: stamp), Enter next row, Alt+←/→ nudge 50 ms, S split, M merge,
 * Insert / N insert, Delete, Ctrl+Z / Ctrl+Shift+Z.
 */
export function CaptionEditor(props: CaptionEditorProps): Element {
  const L = (k: keyof CaptionEditorLabels, d: () => string): string => props.labels?.[k] ?? d();
  const ro = (): boolean => locked(props);
  const part = (k: CaptionEditorPart): boolean => props.parts?.[k] !== false;
  const moving = (): boolean => !still(props.motion);

  // ── the track, its history, the selection ──
  const [cur, write] = bound<CueTrack>(() => val(props.track), EMPTY, (v) => { props.setTrack?.(v); props.onChange?.(v); });
  const cues = (): Cue[] => cur().cues;
  const hist = undoHistory({ mergeMs: 800 });
  const step = (label: string, before: CueTrack, after: CueTrack, merge?: string): void => {
    if (before === after) return;
    hist.push({ label, undo: () => write(before), redo: () => write(after), ...(merge ? { merge } : {}) });
  };
  const commit = (label: string, next: CueTrack, merge?: string): void => {
    const prev = untrack(cur);
    if (ro() || next === prev) return;
    write(next);
    step(label, prev, next, merge);
  };
  const sel = signal<number[]>([]);
  let anchor = -1;
  const primary = (): number => { const s = sel(); return s.length ? s[s.length - 1]! : -1; };
  const isSel = (i: number): boolean => sel().includes(i);
  const select = (i: number, e?: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): void => {
    const n = untrack(cues).length;
    if (i < 0 || i >= n) { sel.set([]); return; }
    if (e?.shiftKey && anchor >= 0) { const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)]; sel.set(Array.from({ length: b - a + 1 }, (_, k) => a + k)); return; }
    if (e?.ctrlKey || e?.metaKey) { const s = untrack(sel); sel.set(s.includes(i) ? s.filter((x) => x !== i) : [...s, i]); anchor = i; return; }
    anchor = i;
    sel.set([i]);
  };
  const scope = (): number[] | null => (untrack(sel).length ? untrack(sel) : null);

  // ── the player: given, made for `media`, or a stand-in whose clock runs by itself ──
  const own = props.player ? null : mediaPlayer(null, { manager: false, duration: props.duration ?? 3600 });
  if (own) onCleanup(() => own.dispose());
  const player: MediaPlayer = props.player ?? own!;
  const now = (): number => player.time();
  const real = (): number => (props.player || val(props.media) ? player.duration() : 0);
  const span = computed(() => Math.max(real(), props.duration ?? 0, (cues()[cues().length - 1]?.end ?? 0) + (real() ? 0 : 5), 5));
  const [zoom, setZoom] = bound<number>(() => val(props.zoom), 100, (v) => props.setZoom?.(v));
  const zoomBy = (f: number): void => setZoom(clamp(Math.round(untrack(zoom) * f), 10, 800));
  const lang = (): string => props.lang ?? cur().lang ?? "tr";

  // ── what was read: format, charset, problems ──
  const info = signal<{ format?: string | undefined; charset?: string | undefined }>({ format: untrack(cur).format });
  const problem = signal<string | null>(null);
  async function read(input: string | ArrayBuffer, name: string | undefined, label: string | null): Promise<void> {
    const d = decodeText(input);
    let track: CueTrack;
    try { track = await parseCaptions(d.text, { ...(name ? { filename: name } : {}), ...(props.lang ? { lang: props.lang } : {}) }); }
    catch (e) {
      // plain lines: one cue per line, ready for tap-to-sync
      if (!d.text.trim() || /^\s*[[{<]/.test(d.text)) { problem.set(t`This file could not be read: ${(e as Error).message}`); return; }
      track = { ...linesToTrack(d.text, props.lang), format: "txt" };
    }
    problem.set(null);
    info.set({ format: track.format, charset: typeof input === "string" ? undefined : d.charset });
    sel.set([]);
    if (label) commit(label, track); else write(track);
  }
  effect(() => {
    const src = val(props.src);
    if (!src) return;
    void import("../../../net/index.ts")
      .then(({ net }) => net.get<Blob | ArrayBuffer | string>(src, { responseType: "blob", report: false, category: "captions" }))
      .then((b) => (b && typeof (b as Blob).arrayBuffer === "function" ? (b as Blob).arrayBuffer() : (b as ArrayBuffer | string)))
      .then((bytes) => read(bytes ?? "", src.split(/[?#]/)[0], null))
      .catch((e: Error) => problem.set(t`This file could not be read: ${e.message}`));
  });
  const openFiles = (files: File[]): void => {
    const f = files[0];
    if (f) void f.arrayBuffer().then((b) => read(b, f.name, L("open", () => t`Open file`)));
  };

  // ── checks ──
  const issues = computed<CueIssue[]>(() => (props.validate === false ? [] : validateCues(cur(), props.validate || undefined)));
  const issuesAt = computed(() => { const m = new Map<number, CueIssue[]>(); for (const x of issues()) (m.get(x.index) ?? m.set(x.index, []).get(x.index)!).push(x); return m; });
  const maxCps = (): number => (props.validate && props.validate.maxCps) || 25;

  // ── edit operations ──
  const focusRow = (i: number): void => { queueMicrotask(() => texts[i]?.focus()); };
  const splitAt = (): void => {
    const a = root.ownerDocument.activeElement as HTMLTextAreaElement | null;
    const ri = a && texts.indexOf(a as HTMLTextAreaElement);
    const i = ri != null && ri >= 0 ? ri : primary() >= 0 ? primary() : untrack(cues).findIndex((c) => c.start <= now() && now() < c.end);
    const c = untrack(cues)[i];
    if (!c) return;
    const inside = now() > c.start && now() < c.end;
    const caret = ri != null && ri >= 0 ? a!.selectionStart : null;
    const r = M.splitCue(untrack(cur), i, caret != null ? null : inside ? now() : null, caret);
    commit(L("split", () => t`Split`), r.track);
    select(r.index);
    if (caret != null) focusRow(r.index);
  };
  const merge = (): void => { const i = primary(); if (i >= 0) { commit(L("merge", () => t`Merge`), M.mergeCues(untrack(cur), i)); select(i); } };
  const insert = (): void => { const r = M.insertCue(untrack(cur), now()); commit(L("insert", () => t`Insert`), r.track); select(r.index); focusRow(r.index); };
  const remove = (): void => { const s = untrack(sel); if (!s.length) return; commit(L("remove", () => t`Delete`), M.deleteCues(untrack(cur), s)); select(Math.min(s[0]!, untrack(cues).length - 1)); };
  const nudge = (d: number): void => { const s = scope(); if (s) commit(L("shift", () => t`Shift`), M.retimeCues(untrack(cur), s, (x) => x + d), "nudge"); };
  const retime = (label: string, f: (x: number) => number): void => commit(label, M.retimeCues(untrack(cur), scope(), f));

  // ── tap-to-sync ──
  const [tap, setTap] = bound<TapMode>(() => val(props.tap), false, (v) => props.setTap?.(v));
  const tapAt = signal<M.TapState | null>(null);
  effect(() => { if (tap()) untrack(() => tapAt.set({ cue: Math.max(0, primary()), word: 0 })); else tapAt.set(null); });
  const stamp = (): void => {
    const mode = untrack(tap), st = untrack(tapAt);
    if (!mode || !st || ro()) return;
    if (!untrack(player.playing)) { void player.play(); return; }
    const before = untrack(cur), r = M.tapStamp(before, st, now(), mode, lang()), next = r.next;
    write(r.track);
    tapAt.set(next);
    hist.push({ label: L("tap", () => t`Tap`), undo: () => { write(before); tapAt.set(st); }, redo: () => { write(r.track); tapAt.set(next); } });
    select(st.cue);
    const row = rows[st.cue];
    if (row && moving()) play(row, [{ opacity: 0.35, transform: "translateX(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "out", fill: "none" });
    row?.scrollIntoView?.({ block: "nearest" });
  };

  // ── export and copy ──
  const filename = (): string => props.filename ?? "captions";
  const exportAs = async (fmt: string): Promise<void> => {
    const text = await writeCaptions(untrack(cur), fmt);
    if (props.onExport) props.onExport(fmt, text);
    else download(`${filename()}.${EXT[fmt] ?? fmt}`, text);
  };
  const copyText = signal("");
  effect(() => { const tk = cur(); void writeCaptions(tk, props.copyFormat ?? "srt").then((s) => { if (untrack(cur) === tk) copyText.set(s); }, () => {}); });

  // ── transcribe (your service) ──
  const busy = signal(false);
  const transcribe = async (): Promise<void> => {
    const fn = props.transcribe;
    if (!fn) return;
    busy.set(true);
    try {
      const src = val(props.media) ?? untrack(player.item)?.src;
      const tk = await fn({ ...(src ? { src } : {}) }, { lang: lang() });
      info.set({ format: tk.format });
      commit(L("transcribe", () => t`Transcribe`), tk);
    } catch (e) { problem.set(t`Transcription failed: ${(e as Error)?.message ?? String(e)}`); }
    finally { busy.set(false); }
  };

  // ── panels: retime, find ──
  const panel = signal<null | "retime" | "find">(null);
  const shiftMs = signal(100), factor = signal(1);
  const find = signal(""), repl = signal(""), matchCase = signal(false), replaced = signal<number | null>(null);
  const finder = computed(() => M.finder(find(), matchCase()));
  const scopeName = (): string => (sel().length ? t`Selection (${sel().length})` : t`All cues`);
  const retimePanel = (): unknown => h("div", { class: "m-ce-panel", role: "group", "aria-label": () => L("retime", () => t`Retime`) },
    h("span", { class: "m-ce-scope" }, scopeName),
    h("label", { class: "m-ce-field" }, h("span", null, () => L("shiftMs", () => t`Shift (ms)`)),
      h(NumberInput, { class: "m-ce-num", value: live(() => shiftMs()), step: 50, onChange: (n: number | null) => shiftMs.set(n ?? 0) })),
    h(Button, { size: "sm", class: "m-ce-shift", disabled: ro, onClick: () => retime(L("shift", () => t`Shift`), (x) => x + untrack(shiftMs) / 1000) }, () => L("shift", () => t`Shift`)),
    h(Button, { size: "sm", variant: "ghost", class: "m-ce-fps-a", disabled: ro, onClick: () => retime("25 → 23.976", (x) => (x * 25) / (24000 / 1001)) }, "25 → 23.976"),
    h(Button, { size: "sm", variant: "ghost", class: "m-ce-fps-b", disabled: ro, onClick: () => retime("23.976 → 25", (x) => (x * (24000 / 1001)) / 25) }, "23.976 → 25"),
    h("label", { class: "m-ce-field" }, h("span", null, () => L("factor", () => t`Factor`)),
      h(NumberInput, { class: "m-ce-num", value: live(() => factor()), step: 0.001, decimals: 4, min: 0.01, onChange: (n: number | null) => factor.set(n || 1) })),
    h(Button, { size: "sm", class: "m-ce-scale", disabled: ro, onClick: () => retime(L("scale", () => t`Scale`), (x) => x * untrack(factor)) }, () => L("scale", () => t`Scale`)));
  const findPanel = (): unknown => h("div", { class: "m-ce-panel", role: "search", "aria-label": () => L("find", () => t`Find and replace`) },
    h("span", { class: "m-ce-scope" }, scopeName),
    h(TextInput, { class: "m-ce-find", value: live(() => find()), placeholder: live(() => L("find", () => t`Find`)), "aria-label": live(() => L("find", () => t`Find`)), onChange: (v: string) => { find.set(v); replaced.set(null); } }),
    h(TextInput, { class: "m-ce-repl", value: live(() => repl()), placeholder: live(() => L("replace", () => t`Replace with`)), "aria-label": live(() => L("replace", () => t`Replace with`)), onChange: (v: string) => repl.set(v) }),
    h(Button, { size: "sm", variant: "ghost", class: "m-ce-case", pressed: matchCase, onClick: () => matchCase.set(!untrack(matchCase)), title: () => L("matchCase", () => t`Match case`) }, "Aa"),
    h(Button, { size: "sm", class: "m-ce-replace", disabled: () => ro() || !find(), onClick: () => { const r = M.replaceText(untrack(cur), untrack(find), untrack(repl), { matchCase: untrack(matchCase), indexes: scope() }); commit(L("replaceAll", () => t`Replace all`), r.track); replaced.set(r.count); } }, () => L("replaceAll", () => t`Replace all`)),
    h("span", { class: "m-ce-count", role: "status" }, () => (replaced() == null ? "" : t`${replaced()} replaced`)));

  // ── keyboard ──
  const onKeyDown = (e: KeyboardEvent): void => {
    if (undoKeys(e, hist)) return;
    const tg = e.target as Element;
    const typing = !!tg.closest?.("input, textarea, select, [contenteditable='true']");
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      nudge((e.key === "ArrowRight" ? 1 : -1) * (isRtl(root) ? -1 : 1) * (e.shiftKey ? NUDGE * 10 : NUDGE));
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " ") {
      if (untrack(tap)) { e.preventDefault(); stamp(); return; }
      if (tg.closest?.("button, [role=slider], a")) return;
      e.preventDefault(); void player.toggle(); return;
    }
    if (ro()) return;
    const k = e.key.toLowerCase();
    if (k === "s") { e.preventDefault(); splitAt(); }
    else if (k === "m") { e.preventDefault(); merge(); }
    else if (k === "n" || e.key === "Insert") { e.preventDefault(); insert(); }
    else if (e.key === "Delete" || (e.key === "Backspace" && tg.closest?.(".m-ce-cue, .m-ce-row"))) { e.preventDefault(); remove(); }
  };

  // ── the timeline: ruler, waveform, cue blocks, word handles, playhead ──
  const major = computed(() => (ZOOMS.find((s) => s * zoom() >= 90) ?? 300));
  const beatList = computed(() => { const b = val(props.bpm); return b ? M.beats(b, span()) : []; });
  const hitT = (x: number, skip: number, e: PointerEvent | null, extra: number[] = []): number | null => {
    if (props.snap === false || e?.altKey) return null;
    const tg: number[] = [untrack(now), ...extra, ...untrack(beatList)];
    untrack(cues).forEach((c, k) => { if (k !== skip) tg.push(c.start, c.end); });
    return M.snapTo(x, tg, 8 / untrack(zoom));
  };
  const snapT = (x: number, skip: number, e: PointerEvent | null, extra: number[] = []): number => hitT(x, skip, e, extra) ?? (e?.altKey ? x : Math.round(x * 100) / 100);
  const px = (s: number): string => `${s * zoom()}px`;
  const blocks: HTMLElement[] = [];
  const shape = computed(() => cues().length);
  const wordShape = computed(() => { const i = primary(); return i >= 0 ? `${i}:${cues()[i]?.words?.length ?? 0}` : ""; });

  // one drag session over a cue: the track at the press, written live, one undo step at the end
  const session = (label: string, onMove: (base: CueTrack, dx: number, e: PointerEvent | null) => CueTrack) => {
    let base: CueTrack = EMPTY;
    return {
      onStart: () => { base = untrack(cur); },
      onMove: (p: { di: number; event: PointerEvent | null }) => write(onMove(base, p.di / untrack(zoom), p.event)),
      onEnd: (_p: unknown, cancelled: boolean) => { if (cancelled) write(base); else step(label, base, untrack(cur)); },
      disabled: ro,
    };
  };
  const grip = (i: number, edge: "start" | "end"): Element => {
    const c = (): Cue | undefined => cues()[i];
    const el = h("span", {
      class: `m-ce-grip m-ce-grip-${edge}`, role: "slider", tabindex: () => (isSel(i) ? "0" : "-1"),
      "aria-label": () => (edge === "start" ? t`Start of cue ${i + 1}` : t`End of cue ${i + 1}`),
      "aria-valuemin": "0", "aria-valuemax": () => String(Math.round(span() * 1000) / 1000), "aria-valuenow": () => String(c()?.[edge] ?? 0),
      "aria-valuetext": () => M.fieldTime(c()?.[edge] ?? 0),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" || e.altKey) return;
        e.preventDefault(); e.stopPropagation();
        const d = (e.key === "ArrowRight" ? 1 : -1) * (isRtl(el) ? -1 : 1) * (e.shiftKey ? 0.5 : NUDGE), v = (untrack(c)?.[edge] ?? 0) + d;
        commit(edge === "start" ? L("start", () => t`Start`) : L("end", () => t`End`), M.retimeCue(untrack(cur), i, edge === "start" ? v : null, edge === "end" ? v : null), `${edge}${i}`);
      },
    }) as HTMLElement;
    draggable(el, { ignore: ".m-ce-none", ...session(edge === "start" ? t`Start` : t`End`, (base, dx, e) => {
      const b = base.cues[i]!, v = snapT(b[edge] + dx, i, e);
      return M.retimeCue(base, i, edge === "start" ? Math.max(v, base.cues[i - 1]?.start ?? 0) : null, edge === "end" ? v : null);
    }) });
    return el;
  };
  const wordGrip = (i: number, w: number): Element => {
    const word = (): { start: number; end: number; text: string } | undefined => cues()[i]?.words?.[w];
    const el = h("span", {
      class: "m-ce-word-grip", role: "slider", tabindex: "0", style: () => ({ "--m-ce-x": px((word()?.start ?? 0) - (cues()[i]?.start ?? 0)) }),
      "aria-label": () => t`Word ${w + 1} of cue ${i + 1}`, "aria-valuetext": () => `${word()?.text.trim() ?? ""} ${M.fieldTime(word()?.start ?? 0)}`,
      "aria-valuemin": "0", "aria-valuemax": () => String(span()), "aria-valuenow": () => String(word()?.start ?? 0),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" || e.altKey) return;
        e.preventDefault(); e.stopPropagation();
        const d = (e.key === "ArrowRight" ? 1 : -1) * (isRtl(el) ? -1 : 1) * (e.shiftKey ? 0.2 : 0.02);
        commit(t`Word ${w + 1} of cue ${i + 1}`, M.setWordTime(untrack(cur), i, w, (untrack(word)?.start ?? 0) + d), `word${i}:${w}`);
      },
    }, h("span", { class: "m-ce-word-text", "aria-hidden": "true" }, () => word()?.text.trim() ?? "")) as HTMLElement;
    draggable(el, { ignore: ".m-ce-none", ...session(t`Word ${w + 1} of cue ${i + 1}`, (base, dx, e) => {
      const ws = base.cues[i]!.words!, b = ws[w]!;
      return M.setWordTime(base, i, w, snapT(b.start + dx, -1, e, ws.map((x) => x.start)));
    }) });
    return el;
  };
  const block = (i: number): HTMLElement => {
    const c = (): Cue => cues()[i] ?? { start: 0, end: 0, text: "" };
    const el = h("div", {
      class: () => cx("m-ce-cue", isSel(i) && "is-selected", issuesAt().has(i) && "is-issue", tapAt()?.cue === i && "is-next", now() >= c().start && now() < c().end && "is-now"),
      style: () => ({ "--m-ce-x": px(c().start), "--m-ce-w": px(Math.max(0, c().end - c().start)) }),
      role: "group", "aria-roledescription": () => t`cue`, tabindex: () => (primary() === i || (primary() < 0 && i === 0) ? "0" : "-1"),
      "aria-label": () => t`Cue ${i + 1}: ${c().text}`, "aria-description": () => t`${M.fieldTime(c().start)} to ${M.fieldTime(c().end)}`,
      onFocus: () => { if (!untrack(sel).includes(i)) select(i); },
      onDblClick: () => { player.seek(untrack(c).start); focusRow(i); },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter") { e.preventDefault(); player.seek(untrack(c).start); return; }
        if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.altKey) {
          e.preventDefault();
          const d = (e.key === "ArrowRight" ? 1 : -1) * (isRtl(el) ? -1 : 1) * (e.shiftKey ? 0.5 : NUDGE);
          commit(L("shift", () => t`Shift`), M.moveCue(untrack(cur), i, untrack(c).start + d), `move${i}`);
        } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const j = clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, untrack(cues).length - 1);
          select(j); blocks[j]?.focus();
        }
      },
    },
    grip(i, "start"),
    h("span", { class: "m-ce-cue-text", "aria-hidden": "true" }, () => (wordShape() && primary() === i && c().words?.length ? "" : c().text)),
    () => { const s = wordShape(); return s && s.startsWith(`${i}:`) ? untrack(() => (cues()[i]?.words ?? []).map((_, w) => wordGrip(i, w))) : null; },
    grip(i, "end")) as HTMLElement;
    draggable(el, {
      ignore: ".m-ce-grip, .m-ce-word-grip", threshold: 3,
      onPress: (e) => { if (!untrack(sel).includes(i) || e.shiftKey || e.ctrlKey || e.metaKey) select(i, e); },
      ...session(t`Move`, (base, dx, e) => {
        const b = base.cues[i]!, len = b.end - b.start;
        let s = b.start + dx;
        const a = hitT(s, i, e), z = hitT(s + len, i, e);
        s = a != null && (z == null || Math.abs(a - s) <= Math.abs(z - len - s)) ? a : z != null ? z - len : e?.altKey ? s : Math.round(s * 100) / 100;
        s = clamp(s, base.cues[i - 1]?.start ?? 0, base.cues[i + 1]?.start ?? Infinity);
        return M.moveCue(base, i, s);
      }),
    });
    return el;
  };
  const wave = (): unknown => {
    if (!part("waveform")) return null;
    const w = props.waveform;
    if (w != null && w !== false) return h("div", { class: "m-ce-wave", "aria-hidden": "true" }, typeof w === "function" ? () => (w as (n: number) => unknown)(span() * zoom()) : w);
    const pk = val(props.peaks);
    if (!pk?.length) return null;
    const n = pk.length;
    return h("svg", { class: "m-ce-wave m-ce-peaks", viewBox: `0 0 ${n} 100`, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
      pk.map((p, k) => { const v = clamp(p, 0, 1) * 96 + 2; return h("rect", { x: k + 0.15, y: 50 - v / 2, width: 0.7, height: v, rx: 0.3 }); }));
  };
  let scroller!: HTMLElement;
  const timeline = (): unknown => (!part("timeline") ? null : (scroller = h("div", { class: "m-ce-scroll", role: "group", "aria-label": () => L("timeline", () => t`Timeline`) },
    h("div", { class: "m-ce-canvas", style: () => ({ "--m-ce-span": px(span()) }) },
      h(TimeRuler, {
        class: "m-ce-ruler", duration: () => span() * 1000, value: () => now() * 1000, major: () => major() * 1000, step: () => (major() * 1000) / (major() >= 1 && major() !== 15 ? 5 : 2),
        format: (ms: number) => M.fieldTime(ms / 1000, major() < 1 ? 1 : 0).replace(/\.0$/, ""), valueText: (ms: number) => M.fieldTime(ms / 1000),
        onSeek: (ms: number) => player.seek(ms / 1000), keyStep: 100, labels: live(() => ({ playhead: L("playhead", () => t`Playhead`) })),
        snap: (ms: number, e: PointerEvent) => snapT(ms / 1000, -1, e) * 1000,
      }),
      h("div", { class: "m-ce-lane" },
        wave,
        () => (beatList().length && beatList().length < 4000 ? h("svg", { class: "m-ce-beats", "aria-hidden": "true", focusable: "false" }, beatList().map((b) => h("line", { x1: b * zoom(), x2: b * zoom(), y1: 0, y2: "100%" }))) : null),
        () => { shape(); return untrack(() => { blocks.length = 0; return cues().map((_, i) => (blocks[i] = block(i))); }); }),
      h("div", { class: "m-ce-playline", "aria-hidden": "true", style: () => ({ "--m-ce-x": px(now()) }) }))) as HTMLElement));
  // follow the playhead while playing; Ctrl+wheel zooms
  effect(() => {
    const x = now() * zoom();
    if (!untrack(player.playing) || !scroller) return;
    const w = scroller.clientWidth, rtl = isRtl(scroller), left = Math.abs(scroller.scrollLeft);
    if (w && (x < left || x > left + w - 24)) scroller.scrollLeft = (rtl ? -1 : 1) * Math.max(0, x - 48);
  });

  // ── the list: editable rows ──
  const rows: HTMLElement[] = [], texts: HTMLTextAreaElement[] = [];
  const timeField = (i: number, edge: "start" | "end"): unknown => {
    let draft: string | null = null;
    const done = (): void => {
      if (draft == null) return;
      const v = Number.parseFloat(draft) >= 0 || /:/.test(draft) ? parseClock(draft) : NaN;
      draft = null;
      if (Number.isFinite(v)) commit(edge === "start" ? L("start", () => t`Start`) : L("end", () => t`End`), M.retimeCue(untrack(cur), i, edge === "start" ? v : null, edge === "end" ? v : null));
      else write({ ...untrack(cur) });
    };
    return h(TextInput, {
      class: `m-ce-time m-ce-${edge}`, value: live(() => M.fieldTime(cues()[i]?.[edge] ?? 0)), inputmode: "decimal", readonly: live(ro),
      "aria-label": live(() => `${edge === "start" ? L("start", () => t`Start`) : L("end", () => t`End`)} ${i + 1}`),
      onChange: (v: string) => { draft = v; }, onBlur: done,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); done(); } },
    });
  };
  const meter = (i: number): Element => {
    const v = (): number => { const c = cues()[i]; return c ? M.cps(c) : 0; };
    const lvl = (): string => (v() > maxCps() ? "over" : v() > maxCps() * 0.8 ? "warn" : "ok");
    return h("span", {
      class: () => cx("m-ce-cps", `is-${lvl()}`), role: "meter", "aria-label": () => L("cps", () => t`Reading speed`), "aria-valuemin": "0", "aria-valuemax": () => String(maxCps()),
      "aria-valuenow": () => String(Math.round(Math.min(v(), 999))), "aria-valuetext": () => t`${Math.round(Math.min(v(), 999))} characters a second`,
    }, h("span", { class: "m-ce-cps-bar", "aria-hidden": "true", style: () => ({ "--m-ce-fill": String(Math.min(1, v() / (maxCps() * 1.25))) }) }), h("span", { class: "m-ce-cps-n" }, () => String(Math.round(Math.min(v(), 999))))) as Element;
  };
  const issueCell = (i: number): unknown => () => {
    const list = issuesAt().get(i);
    if (!list) return null;
    return list.map((x) => h("span", { class: "m-ce-issue" }, h("span", { class: "m-ce-issue-text" }, x.message),
      x.fix && !ro() ? h(Button, { size: "sm", variant: "ghost", class: "m-ce-fix", onClick: () => commit(L("fix", () => t`Fix`), x.fix!()) }, () => L("fix", () => t`Fix`)) : null));
  };
  const row = (i: number): HTMLElement => {
    const c = (): Cue | undefined => cues()[i];
    const hit = (): boolean => { const re = finder(); return !!re && panel() === "find" && !!c() && new RegExp(re.source, re.flags.replace("g", "")).test(c()!.text); };
    const el = h("div", {
      class: () => cx("m-ce-row", isSel(i) && "is-selected", tapAt()?.cue === i && "is-next", issuesAt().has(i) && "is-issue", hit() && "is-match", !!c() && now() >= c()!.start && now() < c()!.end && "is-now"),
      role: "row", "aria-rowindex": String(i + 2), "aria-selected": () => String(isSel(i)),
      onFocusIn: () => { if (!untrack(sel).includes(i)) select(i); },
      onPointerDown: (e: PointerEvent) => { if (e.shiftKey || e.ctrlKey || e.metaKey) { e.preventDefault(); select(i, e); } },
    },
    h("span", { role: "gridcell", class: "m-ce-c-n" }, h(Button, { size: "sm", variant: "ghost", class: "m-ce-n", "aria-label": () => t`Go to cue ${i + 1}`, onClick: () => { select(i); player.seek(untrack(c)?.start ?? 0); } }, String(i + 1))),
    h("span", { role: "gridcell", class: "m-ce-c-start" }, timeField(i, "start")),
    h("span", { role: "gridcell", class: "m-ce-c-end" }, timeField(i, "end")),
    h("span", { role: "gridcell", class: "m-ce-c-text" }, h(Textarea, {
      class: "m-ce-text", rows: 1, autosize: true, value: live(() => c()?.text ?? ""), readonly: live(ro), "aria-label": live(() => `${L("text", () => t`Text`)} ${i + 1}`),
      ref: (ta: HTMLTextAreaElement) => { texts[i] = ta; },
      onChange: (v: string) => commit(L("text", () => t`Text`), M.setCue(untrack(cur), i, { text: v }), `text${i}`),
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); const j = i + 1 < untrack(cues).length ? i + 1 : i; select(j); texts[j]?.focus(); } },
    })),
    h("span", { role: "gridcell", class: "m-ce-c-speaker" }, h(TextInput, {
      class: "m-ce-speaker", value: live(() => c()?.speaker ?? ""), readonly: live(ro), "aria-label": live(() => `${L("speaker", () => t`Speaker`)} ${i + 1}`),
      onChange: (v: string) => commit(L("speaker", () => t`Speaker`), M.setCue(untrack(cur), i, { speaker: v || undefined }), `speaker${i}`),
    })),
    h("span", { role: "gridcell", class: "m-ce-c-cps" }, meter(i)),
    h("span", { role: "gridcell", class: "m-ce-c-issues" }, issueCell(i))) as HTMLElement;
    return el;
  };
  const head = (k: keyof CaptionEditorLabels, d: () => string, cls: string): Element => h("span", { role: "columnheader", class: cls }, () => L(k, d)) as Element;
  const list = (): unknown => (!part("list") ? null : h("div", { class: "m-ce-list", role: "grid", "aria-label": () => L("list", () => t`Cue list`), "aria-rowcount": () => String(cues().length + 1), "aria-multiselectable": "true" },
    h("div", { class: "m-ce-row m-ce-head", role: "row", "aria-rowindex": "1" },
      h("span", { role: "columnheader", class: "m-ce-c-n" }, "#"), head("start", () => t`Start`, "m-ce-c-start"), head("end", () => t`End`, "m-ce-c-end"), head("text", () => t`Text`, "m-ce-c-text"),
      head("speaker", () => t`Speaker`, "m-ce-c-speaker"), head("cps", () => t`Speed`, "m-ce-c-cps"), head("issues", () => t`Issues`, "m-ce-c-issues")),
    () => { shape(); return untrack(() => { rows.length = 0; texts.length = 0; return cues().map((_, i) => (rows[i] = row(i))); }); }));

  // ── toolbar, status, tap bar ──
  const picker = h("input", { type: "file", class: "m-sr-only", tabindex: "-1", accept: ACCEPT, "aria-hidden": "true", onChange: (e: Event) => { const inp = e.target as HTMLInputElement; openFiles(Array.from(inp.files ?? [])); inp.value = ""; } }) as HTMLInputElement;
  const tool = (icon: Parameters<typeof glyph>[0], label: () => string, onClick: () => void, extra: Record<string, unknown> = {}): unknown =>
    h(IconButton, { icon: glyph(icon), label, size: "sm", onClick, onMouseDown: keepFocus, ...extra });
  const toolbar = (): unknown => (!part("toolbar") ? null : h(Toolbar, { class: "m-ce-bar", label: () => L("toolbar", () => t`Editing`) },
    part("transport") ? h("div", { class: "m-ce-transport", role: "group", "aria-label": () => L("playback", () => t`Playback`) },
      h(PlayButton, { player, size: "sm" }),
      h(TimeDisplay, { time: () => now(), duration: () => span(), size: "sm", toggle: false, motion: live(() => props.motion) }),
      h(SpeedControl, { player, compact: true, size: "sm", smartToggle: false, motion: live(() => (props.motion === false ? false : undefined)) })) : null,
    h(Segmented, { class: "m-ce-mode", size: "sm" as const, "aria-label": live(() => L("tap", () => t`Tap to sync`)), value: live(() => tap() || "off"), disabled: live(ro),
      options: live(() => [{ value: "off", label: L("edit", () => t`Edit`) }, { value: "line", label: L("tapLines", () => t`Tap lines`) }, { value: "word", label: L("tapWords", () => t`Tap words`) }]),
      onChange: (v: unknown) => setTap(v === "line" || v === "word" ? v : false) }),
    h("div", { class: "m-ce-tools", role: "group" },
      tool(undoIcon, () => labelWithKey(L("undo", () => t`Undo`), "mod+z"), () => void hist.undo(), { class: "m-ce-undo", disabled: () => !hist.canUndo() }),
      tool(redoIcon, () => labelWithKey(L("redo", () => t`Redo`), "mod+shift+z"), () => void hist.redo(), { class: "m-ce-redo", disabled: () => !hist.canRedo() }),
      h(Button, { size: "sm", variant: "ghost", class: "m-ce-split", onMouseDown: keepFocus, disabled: ro, title: () => labelWithKey(L("split", () => t`Split`), "S"), onClick: splitAt }, () => L("split", () => t`Split`)),
      h(Button, { size: "sm", variant: "ghost", class: "m-ce-merge", disabled: () => ro() || primary() < 0 || primary() >= cues().length - 1, title: () => labelWithKey(L("merge", () => t`Merge`), "M"), onClick: merge }, () => L("merge", () => t`Merge`)),
      tool(plus, () => labelWithKey(L("insert", () => t`Insert`), "N"), insert, { class: "m-ce-insert", disabled: ro }),
      tool(trash, () => labelWithKey(L("remove", () => t`Delete`), "Delete"), remove, { class: "m-ce-delete", disabled: () => ro() || !sel().length })),
    h("div", { class: "m-ce-tools", role: "group" },
      tool(clock, () => L("retime", () => t`Retime`), () => panel.set(untrack(panel) === "retime" ? null : "retime"), { class: "m-ce-retime", pressed: () => panel() === "retime" }),
      tool(search, () => L("find", () => t`Find and replace`), () => panel.set(untrack(panel) === "find" ? null : "find"), { class: "m-ce-findbtn", pressed: () => panel() === "find" }),
      () => (issues().some((x) => x.fix) && !ro() ? h(Button, { size: "sm", variant: "ghost", icon: sparkles, class: "m-ce-fixall", onClick: () => commit(L("fixAll", () => t`Fix all`), fixCues(untrack(cur), props.validate || undefined)) }, () => (props.labels?.fixAll ?? t`Fix all (${issues().length})`)) : null),
      props.transcribe ? h(Button, { size: "sm", variant: "ghost", icon: mic, class: "m-ce-transcribe", loading: busy, disabled: ro, onClick: () => void transcribe() }, () => L("transcribe", () => t`Transcribe`)) : null,
      ro() ? null : tool(upload, () => L("open", () => t`Open file`), () => picker.click(), { class: "m-ce-open" }),
      h(Menu, { label: () => L("export", () => t`Export`), icon: downloadIcon, size: "sm", variant: "ghost", class: "m-ce-export",
        items: () => (props.formats ?? captionFormats()).map((f) => ({ label: f.toUpperCase(), onSelect: () => void exportAs(f) })) }),
      h(CopyButton, { text: () => copyText(), label: () => L("copy", () => t`Copy`), size: "sm", class: "m-ce-copy" }),
      tool(minus, () => L("zoomOut", () => t`Zoom out`), () => zoomBy(1 / 1.5), { class: "m-ce-zoom-out" }),
      tool(plus, () => L("zoomIn", () => t`Zoom in`), () => zoomBy(1.5), { class: "m-ce-zoom-in" }))));
  const status = (): unknown => (!part("status") ? null : h("div", { class: "m-ce-status" },
    () => (info().format ? h(Badge, { size: "xs", class: "m-ce-format" }, String(info().format).toUpperCase()) : null),
    () => (info().charset ? h(Badge, { size: "xs", tone: "neutral", class: "m-ce-charset" }, info().charset!.toUpperCase()) : null),
    h("span", { class: "m-ce-total" }, () => t`${cues().length} cues`),
    () => (issues().length ? h(Badge, { size: "xs", tone: "warn", class: "m-ce-issues" }, () => `${L("issues", () => t`Issues`)}: ${issues().length}`) : null),
    h("span", { class: "m-ce-problem", role: "alert" }, () => problem() ?? "")));
  const tapBar = (): unknown => {
    if (!tap()) return null;
    return h("div", { class: "m-ce-tapbar", role: "group", "aria-label": () => L("tap", () => t`Tap to sync`) },
      h(Button, { class: "m-ce-tap", size: "lg", disabled: () => ro() || !tapAt(), "aria-keyshortcuts": "Space", onMouseDown: keepFocus, onClick: stamp },
        () => (player.playing() ? `${L("tap", () => t`Tap`)} · Space` : L("tapStart", () => t`Play to start tapping`))),
      h("span", { class: "m-ce-tapnext", "aria-live": "polite" }, () => {
        const st = tapAt();
        if (!st) return L("tapDone", () => t`All lines are timed`);
        const c = cues()[st.cue], w = tap() === "word" ? c?.words?.[st.word]?.text.trim() : null;
        return t`Next: ${w ?? c?.text ?? ""}`;
      }),
      h("span", { class: "m-ce-tapcount" }, () => `${Math.min((tapAt()?.cue ?? cues().length) + 1, cues().length)} / ${cues().length}`));
  };
  const mediaBox = (): unknown => {
    const src = val(props.media);
    if (!src || props.player) return null;
    const box = h("div", { class: "m-ce-media" }, h(Media, { src, kind: "auto", controls: false })) as HTMLElement;
    queueMicrotask(() => own?.attach(box.querySelector("audio, video")));
    return box;
  };
  const empty = (): unknown => (cues().length ? null : h("p", { class: "m-ce-empty" }, () => L("empty", () => t`Drop, paste or open a caption file, or insert a line and start typing.`)));

  const over = signal(false);
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-ce", ro() && "is-readonly", tap() && "is-tapping", over() && "is-over", !moving() && "is-still", val(props.class)),
    role: "region", "aria-label": () => L("editor", () => t`Caption editor`), "aria-disabled": () => (props.disabled ? "true" : null),
    onKeyDown,
    onPaste: (e: ClipboardEvent) => {
      if (ro() || (e.target as Element).closest?.("input, textarea") || e.clipboardData?.files?.length) return;
      const text = e.clipboardData?.getData("text/plain");
      if (text?.trim()) { e.preventDefault(); void read(text, undefined, L("open", () => t`Open file`)); }
    },
  },
  toolbar(),
  () => (panel() === "retime" ? retimePanel() : panel() === "find" ? findPanel() : null),
  mediaBox,
  tapBar,
  part("overview") ? h(Seekbar, { class: "m-ce-overview", size: "sm", value: () => now(), duration: () => span(), onSeek: (s: number) => player.seek(s), motion: live(() => props.motion),
    ranges: () => sel().map((k) => cues()[k]).filter(Boolean).map((c) => ({ start: c!.start, end: c!.end })), labels: live(() => ({ seek: L("playhead", () => t`Playhead`) })) }) : null,
  timeline(),
  empty,
  list(),
  status(),
  h("div", { class: "m-ce-drop", "aria-hidden": "true" }, () => L("drop", () => t`Drop a caption file here`)),
  picker) as HTMLElement;
  if (scroller) on(scroller, "wheel", (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
  dropzone(root, { accept: ACCEPT, single: true, paste: true, disabled: ro, onOver: (v) => over.set(v), onFiles: openFiles });
  return root;
}

// "1:23.4", "83.4", "1:02:03.5", "00:01:02,500" → seconds
function parseClock(s: string): number {
  const v = s.trim().replace(",", ".");
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v);
  const p = v.split(":");
  if (p.length < 2 || p.length > 3 || p.some((x) => !/^\d+(\.\d+)?$/.test(x))) return NaN;
  return p.reduce((a, x) => a * 60 + Number(x), 0);
}
