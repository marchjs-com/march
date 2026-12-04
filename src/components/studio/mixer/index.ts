// Mixer (march/media): the mixing console of a studio: one MixerStrip per sound track (in track order, with track
// colours), the bus strips, and a wider master strip that stays in view while the strips scroll sideways. Every change
// goes through the studio (updateTrack, patch buses / master), a fader or knob drag is one undo step; with an
// audioEngine the meters are live and drags are heard while they move.
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop studio, engine, width, sends, inserts, show, labels, motion, motions, insertName
//   DERIVE strip ids (sound tracks), bus ids
//   RENDER div (console, scroller)
//   ROLE region
//   ARIA label
//   COMPOSE MixerStrip
//   WIRE onInsertClick, onInsertBypass
//   ON key Arrows (Ctrl: the same control in the next strip)
//   FOCUS roving
//   MIRROR rtl
//   TRANSLATE text
//   RESPECT reduced-motion / motion off
import "./mixer.css";
import { h } from "../../../dom/h.ts";
import { computed } from "../../../core/reactive.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { still } from "../../../motion/engine/parts.ts";
import { MixerStrip, type MixerStripLabels, type MixerStripPart, type MixerMotion } from "../mixer-strip/index.ts";
import type { Studio } from "../../../studio/core.ts";
import type { EffectRef } from "../../../studio/model.ts";
import type { AudioEngine } from "../../../studio/audio.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Every text of the console (strip texts included). */
export interface MixerLabels extends MixerStripLabels { mixer?: string | undefined; tracks?: string | undefined; buses?: string | undefined }

export interface MixerProps {
  /** The studio whose tracks, buses and master the console shows and edits. @tr Konsolun izlerini, veri yollarını ve ana çıkışını gösterip düzenlediği stüdyo. */
  studio: Pick<Studio, "project" | "do">;
  /** Audio engine: live meters and drag preview. @tr Ses motoru: canlı ölçerler ve sürükleme önizlemesi. */
  engine?: Pick<AudioEngine, "meter" | "preview"> | undefined;
  /** Strip width: "wide" (default) or "narrow". @tr Şerit genişliği: "wide" (varsayılan) ya da "narrow". */
  width?: MaybeFn<"narrow" | "wide" | undefined>;
  /** Send knobs on the strips (default true). @tr Şeritlerde gönderme düğmeleri (varsayılan true). */
  sends?: MaybeFn<boolean | undefined>;
  /** Insert slots on the strips (default true). @tr Şeritlerde araya ekleme yuvaları (varsayılan true). */
  inserts?: MaybeFn<boolean | undefined>;
  /** Bus strips (default true). @tr Veri yolu şeritleri (varsayılan true). */
  buses?: MaybeFn<boolean | undefined>;
  /** The master strip (default true). @tr Ana şerit (varsayılan true). */
  master?: MaybeFn<boolean | undefined>;
  /** Strip parts on / off: `{ arm: false, readout: false }`. @tr Şerit parçaları açık / kapalı: `{ arm: false, readout: false }`. */
  show?: MaybeFn<Partial<Record<MixerStripPart, boolean>> | undefined>;
  /** Which tracks get a strip (default: audio and video tracks). @tr Hangi izlerin şeridi olur (varsayılan: ses ve video izleri). */
  filter?: ((track: { id: string; kind: string }) => boolean) | undefined;
  /** Name of an insert in its slot (default its id). @tr Bir araya eklemenin yuvasındaki adı (varsayılan kimliği). */
  insertName?: ((ref: EffectRef) => string) | undefined;
  /** An insert slot was pressed: `target` is a track id, a bus id or "master"; ref null for the empty slot. @tr Bir ekleme yuvasına basıldı: `target` bir iz, bir veri yolu kimliği ya da "master"; boş yuvada ref null. */
  onInsertClick?: ((target: string, index: number, ref: EffectRef | null) => void) | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: MaybeFn<MixerLabels | undefined>;
  /** Motion: on (default), or false / "none". @tr Hareket: açık (varsayılan) ya da false / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Replace or switch off a strip motion (`press`, `solo`). @tr Bir şerit hareketini değiştir ya da kapat (`press`, `solo`). */
  motions?: { press?: MixerMotion | undefined; solo?: MixerMotion | undefined } | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const sound = (k: string): boolean => k === "audio" || k === "video";

/** `<Mixer studio={s} engine={engine} onInsertClick={(target, i, ref) => pick(target, i, ref)} />` */
export function Mixer(props: MixerProps): Element {
  const L = (): MixerLabels => val(props.labels) ?? {};
  // ids only: a strip stays while its track changes (it keeps focus and a drag)
  const same = (a: readonly string[] | undefined, b: readonly string[] | undefined): boolean => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
  const trackIds = computed(() => props.studio.project().tracks.filter((x) => (props.filter ? props.filter(x) : sound(x.kind))).map((x) => x.id), { equals: same });
  const busIds = computed(() => (val(props.buses) === false ? [] : props.studio.project().buses.map((b) => b.id)), { equals: same });
  const show = (): Partial<Record<MixerStripPart, boolean>> => ({ sends: val(props.sends) !== false, inserts: val(props.inserts) !== false, ...val(props.show) });
  const common = (target: string, own: { track?: string; bus?: string; master?: boolean }): Record<string, unknown> => ({
    ...own,
    studio: props.studio, engine: props.engine, insertName: props.insertName, motions: props.motions,
    get labels() { return L(); }, get motion() { return val(props.motion); }, get width() { return val(props.width); }, get show() { return show(); },
    onInsertClick: (i: number, ref: EffectRef | null) => props.onInsertClick?.(target, i, ref),
  });

  const scroller = h("div", { class: "m-mixer-scroll" },
    h("div", { class: "m-mixer-tracks", role: "group", "aria-label": () => L().tracks ?? t`Tracks` },
      h(For, { each: trackIds, children: (id: () => string) => h(MixerStrip, common(id(), { track: id() })) })),
    () => (busIds().length ? h("div", { class: "m-mixer-buses", role: "group", "aria-label": () => L().buses ?? t`Buses` },
      h(For, { each: busIds, children: (id: () => string) => h(MixerStrip, common(id(), { bus: id() })) })) : null),
    () => (val(props.master) === false ? null : h("div", { class: "m-mixer-master" }, h(MixerStrip, common("master", { master: true })))));

  const root = h("div", {
    class: () => cx("m-mixer", val(props.width) === "narrow" && "is-narrow", still(props.motion) && "is-still", val(props.class)),
    role: "region", "aria-label": () => L().mixer ?? t`Mixer`,
  }, scroller) as HTMLElement;

  // Ctrl + ← / → / Home / End: the same control in the neighbouring strip (before the control itself turns)
  on(root, "keydown", (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const at = e.target as HTMLElement, strip = at.closest?.(".m-mixer-strip");
    if (!strip) return;
    const kind = ["m-mixer-strip-fader", "m-mixer-strip-pan", "m-mixer-strip-toggles", "m-mixer-strip-sends", "m-mixer-strip-inserts", "m-mixer-strip-readout"].find((c) => at.closest(`.${c}`));
    const pick = (s: Element): HTMLElement | null => {
      if (!kind) return s.querySelector<HTMLElement>("input, [role=slider], button");
      const part = s.querySelector(`.${kind}`);
      return part ? (part.matches("button") ? (part as HTMLElement) : part.querySelector<HTMLElement>("input, [role=slider], button[tabindex='0'], button")) : null;
    };
    const strips = [...root.querySelectorAll(".m-mixer-strip")];
    const items = strips.map((s) => (s === strip ? at : pick(s))).filter((x): x is HTMLElement => !!x);
    if (roving(e, items, { horizontal: true, wrap: false })) e.stopPropagation();
  }, { capture: true });
  return root;
}
