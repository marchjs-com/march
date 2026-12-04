// CoursePlayer (march/video): the lesson player of an online course. A VideoPlayer (march/player) with a side column of
// three views on a Segmented switch: Lessons (EpisodeList in lessons mode: sections, a completed tick per lesson, the
// one playing marked), Notes (notes pinned to a time: "Add note at 4:12" takes the time you started typing, a press on
// a note seeks there; kept in local storage) and Transcript (TranscriptView following the video, every word seeks). A
// lesson counts as complete at 90 % (or its end) and the course bar fills; at the end the next lesson starts. Every
// part can be turned off (`parts`), every text replaced (`labels`), every motion stopped.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop sections, lesson, completed, notes, notesKey, completeAt, autoNext, parts, labels, motion
//   STATE lesson id, done ids, notes, view (lessons | notes | transcript), draft (+ the time typing started)
//   DERIVE order, lesson, next, course progress
//   COMPOSE VideoPlayer, EpisodeList, Segmented, TranscriptView, TextInput, Button, IconButton, ListRow, Progress, SectionLabel
//   REACT time ≥ completeAt × duration → complete ; ended → next lesson
//   STORE local (notes) [storage().local]
//   ON key Enter (note field) → add       FORMAT duration      TRANSLATE text
//   EMIT lessonChange, complete, notesChange
import "./course-player.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { storage } from "../../../managers/storage/index.ts";
import { x as closeGlyph } from "../../../icons/glyphs/x.ts";
import type { VideoHandle } from "../../../av/types.ts";
import type { Chapter } from "../../../captions/model.ts";
import { VideoPlayer, type VideoPlayerProps } from "../../player/video-player/index.ts";
import type { CaptionTrackRef } from "../../player/caption-overlay/index.ts";
import { TranscriptView } from "../../player/transcript-view/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { EpisodeList, type Episode } from "../episode-list/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One lesson: an EpisodeList entry plus what plays. @tr Bir ders: EpisodeList girdisi ve oynayan. */
export interface CourseLesson extends Episode {
  /** The video URL. @tr Video adresi. */
  src: string;
  poster?: string | undefined;
  /** Transcript: a caption file URL (WebVTT, SRT…; the Transcript view). @tr Döküm: altyazı dosyası adresi. */
  transcript?: string | undefined;
  tracks?: readonly CaptionTrackRef[] | undefined;
  chapters?: readonly Chapter[] | undefined;
}
/** A section of the course. @tr Kursun bir bölümü. */
export interface CourseSection { id: string | number; title: string; items: readonly CourseLesson[] }
/** A note pinned to a time of a lesson. @tr Bir dersin bir anına iliştirilmiş not. */
export interface CourseNote { id: string; lesson: string | number; time: number; text: string }

/** Parts that can be turned off (each default true). @tr Kapatılabilir parçalar (her biri varsayılan true). */
export interface CoursePlayerParts { lessons?: boolean; notes?: boolean; transcript?: boolean; progress?: boolean }
/** Every text of a CoursePlayer. @tr CoursePlayer'ın her metni. */
export interface CoursePlayerLabels {
  lessons?: string; notes?: string; transcript?: string; views?: string;
  /** "Add note at {time}". @tr "{time} anına not ekle". */
  addNote?: (time: string) => string;
  notePlaceholder?: string; noNotes?: string; removeNote?: string;
  /** "{done} of {total} lessons complete". @tr "{total} dersten {done} tamamlandı". */
  progress?: (done: number, total: number) => string;
}

export interface CoursePlayerProps {
  /** The course: sections of lessons. @tr Kurs: ders bölümleri. */
  sections: MaybeFn<readonly CourseSection[]>;
  /** The lesson playing (default the first not completed). @tr Oynayan ders (varsayılan tamamlanmamış ilk). */
  lesson?: MaybeFn<string | number | null | undefined>;
  /** Called when another lesson starts. @tr Başka bir ders başlayınca çağrılır. */
  onLessonChange?: Handler<[lesson: CourseLesson]> | undefined;
  /** Completed lesson ids (merged with the ones completed here). @tr Tamamlanan ders kimlikleri. */
  completed?: MaybeFn<readonly (string | number)[] | undefined>;
  /** A lesson was completed (watched to `completeAt` or its end). @tr Bir ders tamamlandı. */
  onComplete?: Handler<[lesson: CourseLesson]> | undefined;
  /** Share of a lesson that completes it (0.9). @tr Bir dersi tamamlayan oran (0.9). */
  completeAt?: number | undefined;
  /** Start the next lesson at the end (default true). @tr Sonunda sıradaki derse geç (varsayılan true). */
  autoNext?: MaybeFn<boolean | undefined>;
  /** The notes (wins over the stored ones). @tr Notlar (saklananlardan önce gelir). */
  notes?: MaybeFn<readonly CourseNote[] | undefined>;
  /** Called with every notes list after a change. @tr Her değişiklikten sonra not listesiyle çağrılır. */
  onNotesChange?: Handler<[notes: CourseNote[]]> | undefined;
  /** Local storage key of the notes (default "m-course-notes"); false: not stored. @tr Notların yerel depolama anahtarı; false: saklanmaz. */
  notesKey?: string | false | undefined;
  /** The view shown first (lessons). @tr İlk gösterilen görünüm. */
  view?: "lessons" | "notes" | "transcript" | undefined;
  /** Parts to turn off. @tr Kapatılacak parçalar. */
  parts?: CoursePlayerParts | undefined;
  /** More VideoPlayer props. @tr Diğer VideoPlayer prop'ları. */
  player?: Partial<VideoPlayerProps> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: CoursePlayerLabels | undefined;
  /** false: no motion; reduced motion is respected. @tr false: hareket yok. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type View = "lessons" | "notes" | "transcript";
const loadNotes = (key: string | false): CourseNote[] => {
  if (!key) return [];
  try { return storage().local.getSync<CourseNote[]>(key, []) ?? []; } catch { return []; }
};
const saveNotes = (key: string | false, v: readonly CourseNote[]): void => {
  if (!key) return;
  try { storage().local.setSync(key, v); } catch { /* memory only */ }
};

/** `<CoursePlayer sections={course} completed={done} onComplete={(l) => markDone(l.id)} />` */
export function CoursePlayer(props: CoursePlayerProps): Element {
  const L = (): CoursePlayerLabels => props.labels ?? {};
  const on = (k: keyof CoursePlayerParts): boolean => props.parts?.[k] !== false;
  const order = computed((): readonly CourseLesson[] => (val(props.sections) ?? []).flatMap((s) => s.items));
  const doneHere = signal<ReadonlySet<string | number>>(new Set());
  const isDone = (id: string | number): boolean => doneHere().has(id) || (val(props.completed) ?? []).includes(id);
  const firstOpen = (): string | number | null => order().find((l) => !l.locked && !isDone(l.id))?.id ?? order()[0]?.id ?? null;
  const currentId = signal<string | number | null>(untrack(() => val(props.lesson) ?? firstOpen()));
  effect(() => { const c = val(props.lesson); if (c != null) untrack(() => currentId.set(c)); });
  const index = computed(() => { const i = order().findIndex((x) => x.id === currentId()); return i < 0 ? 0 : i; });
  const lesson = computed((): CourseLesson | null => order()[index()] ?? null);
  const next = computed((): CourseLesson | null => { const list = order(); for (let i = index() + 1; i < list.length; i++) if (!list[i]!.locked) return list[i]!; return null; });
  const doneCount = computed(() => order().filter((l) => isDone(l.id)).length);

  const views = (): View[] => (["lessons", "notes", "transcript"] as View[]).filter((v) => on(v) && (v !== "transcript" || order().some((l) => !!l.transcript)));
  const view = signal<View>(props.view ?? "lessons");
  const shown = (): View | null => { const list = views(); return list.includes(view()) ? view() : list[0] ?? null; };

  const key = props.notesKey === undefined ? "m-course-notes" : props.notesKey;
  const notes = signal<CourseNote[]>([...(untrack(() => val(props.notes)) ?? loadNotes(key))]);
  effect(() => { const n = val(props.notes); if (n) untrack(() => notes.set([...n])); });
  const setNotes = (n: CourseNote[]): void => { notes.set(n); saveNotes(key, n); props.onNotesChange?.(n); };
  const draft = signal("");
  let draftAt: number | null = null;

  const handle = signal<VideoHandle | null>(null);
  const complete = (l: CourseLesson): void => {
    if (isDone(l.id)) return;
    doneHere.set(new Set([...doneHere.peek(), l.id]));
    props.onComplete?.(l);
  };
  const start = (l: CourseLesson): void => { if (!l.locked) currentId.set(l.id); };
  const bind = (p: VideoHandle): void => {
    if (handle.peek() === p) return;
    handle.set(p);
    p.on("ended", () => {
      const l = lesson.peek();
      if (l) complete(l);
      const n = next.peek();
      if (n && val(props.autoNext) !== false) start(n);
    });
  };
  effect(() => { const l = lesson(); if (l) untrack(() => { draft.set(""); draftAt = null; props.onLessonChange?.(l); }); });
  // complete at `completeAt` of the length
  effect(() => {
    const p = handle(), l = lesson();
    if (!p || !l) return;
    const d = p.duration() || l.duration || 0;
    if (d > 0 && p.time() >= d * (props.completeAt ?? 0.9)) untrack(() => complete(l));
  });

  // notes
  const now = (): number => handle()?.time() ?? 0;
  const addNote = (): void => {
    const text = draft.peek().trim(), l = lesson.peek();
    if (!text || !l) return;
    const at = draftAt ?? now();
    setNotes([...notes.peek(), { id: uid("m-note"), lesson: l.id, time: at, text }].sort((a, b) => (a.lesson === b.lesson ? a.time - b.time : 0)));
    draft.set(""); draftAt = null;
  };
  const seek = (s: number): void => { const p = handle.peek(); if (p) { p.seek(s); p.play().catch(() => {}); } };
  const notesView = (): unknown =>
    h("div", { class: "m-cp-notes" },
      h("div", { class: "m-cp-note-add" },
        h(TextInput, {
          class: "m-cp-note-field", value: draft, placeholder: L().notePlaceholder ?? t`Write a note…`, ariaLabel: L().notes ?? t`Notes`,
          onChange: (v: string) => { if (!v) draftAt = null; else if (draftAt == null) draftAt = now(); },
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addNote(); } },
        }),
        h(Button, { class: "m-cp-note-btn", size: "sm", variant: "primary", onClick: addNote,
          children: () => { const s = formatDuration(Math.round(now()) * 1000); return L().addNote?.(s) ?? t`Add note at ${s}`; } })),
      () => {
        const l = lesson(), mine = notes().filter((n) => n.lesson === l?.id);
        return untrack(() => mine.length
        ? h("ol", { class: "m-cp-note-list" }, mine.map((n) => h(ListRow, {
          as: "li", class: "m-cp-note", size: "sm", align: "start",
          lead: h(Button, { class: "m-cp-note-time", size: "sm", variant: "ghost", onClick: () => seek(n.time), children: formatDuration(n.time * 1000) }),
          title: n.text,
          trail: h(IconButton, { class: "m-cp-note-remove", size: "sm", icon: closeGlyph, label: L().removeNote ?? t`Remove note`, onClick: () => setNotes(notes.peek().filter((x) => x.id !== n.id)) }),
        })))
        : h("p", { class: "m-cp-empty" }, L().noNotes ?? t`No notes yet: write one while you watch, it keeps the moment.`));
      });

  const viewName = (v: View): string => (v === "lessons" ? L().lessons ?? t`Lessons` : v === "notes" ? L().notes ?? t`Notes` : L().transcript ?? t`Transcript`);
  const panelId = uid("m-cp-view");
  const side = (): unknown => {
    const list = views();
    if (!list.length) return null;
    return h("aside", { class: "m-cp-side" },
      on("progress") ? h("div", { class: "m-cp-course" },
        h(SectionLabel, { as: "h3", class: "m-cp-course-label", label: () => L().progress?.(doneCount(), order().length) ?? t`${doneCount()} of ${order().length} lessons complete` }),
        h(Progress, { class: "m-cp-course-bar", value: () => (order().length ? (doneCount() / order().length) * 100 : 0), size: "sm", decorative: true })) : null,
      list.length > 1 ? h(Segmented, { class: "m-cp-views", size: "sm" as const, ariaLabel: L().views ?? t`Side panel`, get value() { return shown() as unknown; },
        setValue: (v: unknown) => view.set(v as View), options: list.map((v) => ({ value: v, label: viewName(v) })) }) : null,
      h("div", { class: "m-cp-view", id: panelId }, () => {
        const v = shown();
        return untrack(() => v === "lessons"
          ? h(EpisodeList, {
            class: "m-cp-lessons", mode: "lessons", seasons: () => val(props.sections), current: () => lesson()?.id ?? null,
            completed: (e: Episode) => isDone(e.id), onPick: (e: Episode) => { const found = order().find((x) => x.id === e.id); if (found) start(found); },
            motion: () => (still(props.motion) ? false : undefined),
          })
          : v === "notes" ? notesView()
          : v === "transcript" && handle() ? h(TranscriptView, { class: "m-cp-transcript", player: handle()!, src: () => lesson()?.transcript ?? null, motion: () => !still(props.motion) })
          : null);
      }));
  };

  const vp = props.player ?? {};
  return h("div", { class: () => cx("m-cp", val(props.class)) },
    h(VideoPlayer, {
      ...vp,
      class: cx("m-cp-video", vp.class as string | undefined),
      src: () => lesson()?.src, poster: () => lesson()?.poster ?? lesson()?.image, title: () => lesson()?.title, tracks: () => lesson()?.tracks,
      get chapters() { return lesson()?.chapters; },
      marks: () => (on("notes") ? notes().filter((n) => n.lesson === lesson()?.id).map((n) => ({ time: n.time, label: n.text })) : undefined),
      motion: props.motion,
      onReady: (p: VideoHandle) => { bind(p); vp.onReady?.(p); },
      overlay: (p: VideoHandle) => (bind(p), vp.overlay ? (typeof vp.overlay === "function" ? (vp.overlay as (x: VideoHandle) => unknown)(p) : vp.overlay) : null),
    }),
    untrack(side)) as Element;
}
