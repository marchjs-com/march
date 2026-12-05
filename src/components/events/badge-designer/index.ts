// BadgeDesigner (march/events): name badges and labels for an event, designed once and printed for everyone. The list
// of people is typed or pasted one per line ("Name; Role; Company"); the design has a size (card badge, lanyard badge,
// sticker label), a layout, an accent band, the event's name and an optional QR code per person (QrCode). Every badge
// appears on sheets in PrintPreview, cut marks and all, ready to print or save as PDF; choosing a badge in the list
// shows it big beside the controls.
//
// READ prop people (bind), size (bind), layout (bind), accent (bind), event, qr (bind), code, accents, controls, labels, motion
// STATE people text, size, layout, accent, qr (local when not bound)
// DERIVE the people (parsed lines), sheet columns
// COMPOSE PrintPreview, QrCode, Segmented, Swatch, Toggle, TextInput, Textarea
// ANIMATE badges pop in when the list grows (play)
// TRANSLATE every text
import "./badge-designer.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { PrintPreview } from "../../files/print-preview/index.ts";
import { QrCode } from "../../data/qr-code/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One person on a badge. @tr Yaka kartındaki bir kişi. */
export interface BadgePerson { name: string; role?: string | undefined; org?: string | undefined; code?: string | undefined }
/** "card" (86 × 54 mm), "lanyard" (100 × 140 mm) or "label" (70 × 37 mm). @tr "card" (86 × 54 mm), "lanyard" (100 × 140 mm) ya da "label" (70 × 37 mm). */
export type BadgeSize = "card" | "lanyard" | "label";
/** Badge sizes in millimetres. @tr Milimetre olarak kart boyutları. */
export const BADGE_SIZES: Record<BadgeSize, [number, number]> = { card: [86, 54], lanyard: [100, 140], label: [70, 37] };

/** Own texts. @tr Kendi metinler. */
export interface BadgeDesignerLabels {
  people?: string | undefined;
  peopleHint?: string | undefined;
  event?: string | undefined;
  size?: string | undefined;
  card?: string | undefined;
  lanyard?: string | undefined;
  label?: string | undefined;
  layout?: string | undefined;
  horizontal?: string | undefined;
  vertical?: string | undefined;
  accent?: string | undefined;
  qr?: string | undefined;
  count?: ((n: number) => string) | undefined;
  badge?: ((name: string) => string) | undefined;
}

export interface BadgeDesignerProps {
  /** The people; `bind:people`. @tr Kişiler; `bind:people`. */
  people?: MaybeFn<readonly BadgePerson[] | undefined>;
  /** Writes the people back (`bind:people`). @tr Kişileri geri yazar (`bind:people`). */
  setPeople?: ((v: BadgePerson[]) => void) | undefined;
  /** The event's name on every badge. @tr Her kartta etkinliğin adı. */
  event?: MaybeFn<string | undefined>;
  /** Writes the event's name back (`bind:event`). @tr Etkinlik adını geri yazar (`bind:event`). */
  setEvent?: ((v: string) => void) | undefined;
  /** "card" (default), "lanyard" or "label"; `bind:size`. @tr "card" (varsayılan), "lanyard" ya da "label"; `bind:size`. */
  size?: MaybeFn<BadgeSize | undefined>;
  /** Writes the size back (`bind:size`). @tr Boyutu geri yazar (`bind:size`). */
  setSize?: ((v: BadgeSize) => void) | undefined;
  /** "horizontal" (default) or "vertical"; `bind:layout`. @tr "horizontal" (varsayılan) ya da "vertical"; `bind:layout`. */
  layout?: MaybeFn<"horizontal" | "vertical" | undefined>;
  /** Writes the layout back (`bind:layout`). @tr Düzeni geri yazar (`bind:layout`). */
  setLayout?: ((v: "horizontal" | "vertical") => void) | undefined;
  /** Band colour, a theme token (default "brand-orange"); `bind:accent`. @tr Bant rengi, bir tema jetonu (varsayılan "brand-orange"); `bind:accent`. */
  accent?: MaybeFn<string | undefined>;
  /** Writes the accent back (`bind:accent`). @tr Vurguyu geri yazar (`bind:accent`). */
  setAccent?: ((v: string) => void) | undefined;
  /** The accent choices (theme tokens). @tr Vurgu seçenekleri (tema jetonları). */
  accents?: readonly string[] | undefined;
  /** A QR code on every badge; `bind:qr`. @tr Her kartta QR kod; `bind:qr`. */
  qr?: MaybeFn<boolean | undefined>;
  /** Writes the QR choice back (`bind:qr`). @tr QR seçimini geri yazar (`bind:qr`). */
  setQr?: ((v: boolean) => void) | undefined;
  /** The QR text of a person (default their `code`, else the name). @tr Bir kişinin QR metni (varsayılan `code`, yoksa adı). */
  code?: ((p: BadgePerson) => string) | undefined;
  /** The design controls and the list (default true); false shows only the sheets. @tr Tasarım denetimleri ve liste (varsayılan true); false yalnız sayfaları gösterir. */
  controls?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: BadgeDesignerLabels | undefined;
  /** false / "none": badges appear without the pop (reduced motion does the same). @tr false / "none": kartlar animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const ACCENTS = ["brand-orange", "brand-blue", "brand-green", "brand-purple", "brand-pink", "neutral"];
/** People from lines "Name; Role; Company" (commas or tabs work too, from a spreadsheet). @tr "Ad; Görev; Şirket" satırlarından kişiler (tablodan gelen virgül ya da sekme de olur). */
export function parsePeople(text: string): BadgePerson[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name = "", role, org] = (/[;\t]/.test(l) ? l.split(/\s*[;\t]\s*/) : l.split(/\s*,\s*/)).map((x) => x.trim());
    return { name, ...(role ? { role } : {}), ...(org ? { org } : {}) };
  });
}
const toText = (list: readonly BadgePerson[]): string => list.map((p) => [p.name, p.role, p.org].filter((x) => x != null && x !== "").join("; ")).join("\n");

/** `<BadgeDesigner event="HADİ Meetup" bind:people={$people} />` */
export function BadgeDesigner(props: BadgeDesignerProps): Element {
  const L = (): BadgeDesignerLabels => props.labels ?? {};
  const [people, setPeople] = model<readonly BadgePerson[]>(props, untrack(() => [{ name: "Ayşe Yılmaz", role: t`Speaker`, org: "HADİ" }, { name: "Mert Kaya", role: t`Guest`, org: "Studio Nar" }]), "people");
  const [event, setEvent] = model<string>(props, "HADİ Meetup", "event");
  const [size, setSize] = model<BadgeSize>(props, "card", "size");
  const [layout, setLayout] = model<"horizontal" | "vertical">(props, "horizontal", "layout");
  const [accent, setAccent] = model<string>(props, "brand-orange", "accent");
  const [qr, setQr] = model<boolean>(props, true, "qr");
  const codeOf = (p: BadgePerson): string => props.code?.(p) ?? p.code ?? p.name;
  const mm = computed(() => { const [w, hh] = BADGE_SIZES[size()]; return layout() === "vertical" && w > hh ? [hh, w] : [w, hh]; });

  let shown = 0;
  const badge = (p: BadgePerson, i: number): Element => {
    const el = h("div", { class: () => cx("m-badge-card", `is-${size()}`, `is-${layout()}`), "aria-label": L().badge?.(p.name) ?? t`Badge of ${p.name}`, role: "img",
      style: () => ({ inlineSize: `${mm()[0]}mm`, blockSize: `${mm()[1]}mm`, "--m-badge-c": `var(--m-${accent()})` }) },
      h("div", { class: "m-badge-band" }, h("span", { class: "m-badge-event" }, event)),
      h("div", { class: "m-badge-body" },
        h("div", { class: "m-badge-text" },
          h("strong", { class: "m-badge-name" }, p.name),
          p.role ? h("span", { class: "m-badge-role" }, p.role) : null,
          p.org ? h("span", { class: "m-badge-org" }, p.org) : null),
        () => (qr() && size() !== "label" ? h(QrCode, { class: "m-badge-qr", value: codeOf(p), size: size() === "lanyard" ? 96 : 64, margin: 1, motion: false, appear: false, label: t`QR code of ${p.name}` }) : null))) as HTMLElement;
    if (i >= shown && !still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["scale(.92)", "none"] }, { duration: 240, delay: Math.min(8, i - shown) * 30, easing: "out" }));
    return el;
  };
  const sheet = h("div", { class: "m-badge-sheet" }, () => { const list = people(); const out = list.map(badge); shown = list.length; return out; });

  const controls = (): unknown => h("div", { class: "m-badge-controls" },
    h("label", { class: "m-badge-field" }, h("span", { class: "m-badge-cap" }, () => L().event ?? t`Event name`), h(TextInput, { value: live(event), onChange: (v: string) => setEvent(v) })),
    h("div", { class: "m-badge-row" },
      h(Segmented, { size: "sm" as const, "aria-label": L().size ?? t`Size`, value: live(size), onChange: (v: BadgeSize | null) => { if (v) setSize(v); },
        get options() { return [{ value: "card", label: L().card ?? t`Card` }, { value: "lanyard", label: L().lanyard ?? t`Lanyard` }, { value: "label", label: L().label ?? t`Label` }]; } }),
      h(Segmented, { size: "sm" as const, "aria-label": L().layout ?? t`Layout`, value: live(layout), onChange: (v: "horizontal" | "vertical" | null) => { if (v) setLayout(v); },
        get options() { return [{ value: "horizontal", label: L().horizontal ?? t`Horizontal` }, { value: "vertical", label: L().vertical ?? t`Vertical` }]; } })),
    h("div", { class: "m-badge-row" },
      h("div", { class: "m-badge-accents", role: "radiogroup", "aria-label": () => L().accent ?? t`Accent colour` },
        ...(props.accents ?? ACCENTS).map((c) => h(Swatch, { color: c, size: "sm", shape: "circle", role: "radio", label: c, selected: () => accent() === c, mark: true, onClick: () => setAccent(c) }))),
      h(Toggle, { value: live(qr), setValue: (v: boolean | null) => setQr(!!v), label: () => L().qr ?? t`QR code` })),
    h("label", { class: "m-badge-field" }, h("span", { class: "m-badge-cap" }, () => `${L().people ?? t`People`} · ${L().count?.(people().length) ?? t`${people().length} badges`}`),
      h(Textarea, { rows: 6, value: live(() => toText(people())), placeholder: L().peopleHint ?? t`Name; Role; Company — one person per line`, onChange: (v: string) => setPeople(parsePeople(v)) })));

  return h("div", { class: () => cx("m-badge", val(props.class)) },
    () => (val(props.controls) === false ? null : controls()),
    h(PrintPreview, { class: "m-badge-print", margins: "narrow", footer: false, get title() { return event(); }, get motion() { return val(props.motion); } }, sheet)) as Element;
}
