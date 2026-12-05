// CvBuilder (march/life): write a CV and see it as paper. On one side the editor: you (name, title, contact), a summary,
// experience and education entries to add, edit and remove, skills and languages as tags (TagInput); on the other the
// CV in one of three templates (classic, modern with a coloured side column, compact), in an accent colour of the
// theme, on A4 or Letter sheets in PrintPreview: Print or "Save as PDF" from the browser. On a narrow screen a switch
// shows one side at a time. The CV is yours through bind:value.
//
// READ prop value (bind), template (bind), accent (bind), view (bind), paper, accents, labels, motion
// STATE value, template, accent, view (local when not bound)
// COMPOSE PrintPreview, TextInput, Textarea, TagInput, Button, IconButton, Segmented, Swatch, Disclosure
// ANIMATE a new entry slides in, a template change cross-fades the sheet (play)
// TRANSLATE every text
import "./cv-builder.css";
import { untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { phone } from "../../../icons/glyphs/phone.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { link } from "../../../icons/glyphs/link.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { PrintPreview, type PaperSize } from "../../files/print-preview/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { TagInput } from "../../entry/tag-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A job or a school. @tr Bir iş ya da okul. */
export interface CvEntry { id: string; role: string; org: string; start?: string | undefined; end?: string | undefined; text?: string | undefined }
/** A CV. @tr Bir özgeçmiş. */
export interface CvData {
  name: string;
  title?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  location?: string | undefined;
  website?: string | undefined;
  summary?: string | undefined;
  experience: CvEntry[];
  education: CvEntry[];
  skills: string[];
  languages: string[];
}
/** The CV's look. @tr Özgeçmişin görünümü. */
export type CvTemplate = "classic" | "modern" | "compact";

/** Own texts. @tr Kendi metinler. */
export interface CvBuilderLabels {
  you?: string | undefined;
  name?: string | undefined;
  title?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  location?: string | undefined;
  website?: string | undefined;
  summary?: string | undefined;
  experience?: string | undefined;
  education?: string | undefined;
  skills?: string | undefined;
  languages?: string | undefined;
  role?: string | undefined;
  org?: string | undefined;
  school?: string | undefined;
  degree?: string | undefined;
  start?: string | undefined;
  end?: string | undefined;
  details?: string | undefined;
  addJob?: string | undefined;
  addSchool?: string | undefined;
  remove?: ((what: string) => string) | undefined;
  present?: string | undefined;
  template?: string | undefined;
  classic?: string | undefined;
  modern?: string | undefined;
  compact?: string | undefined;
  accent?: string | undefined;
  edit?: string | undefined;
  preview?: string | undefined;
  contact?: string | undefined;
}

export interface CvBuilderProps {
  /** The CV; `bind:value`. @tr Özgeçmiş; `bind:value`. */
  value?: MaybeFn<CvData | undefined>;
  /** Writes the CV back (`bind:value`). @tr Özgeçmişi geri yazar (`bind:value`). */
  setValue?: ((v: CvData) => void) | undefined;
  /** "classic" (default), "modern" or "compact"; `bind:template`. @tr "classic" (varsayılan), "modern" ya da "compact"; `bind:template`. */
  template?: MaybeFn<CvTemplate | undefined>;
  /** Writes the template back (`bind:template`). @tr Şablonu geri yazar (`bind:template`). */
  setTemplate?: ((v: CvTemplate) => void) | undefined;
  /** Accent colour, a theme token (default "brand-blue"); `bind:accent`. @tr Vurgu rengi, bir tema jetonu (varsayılan "brand-blue"); `bind:accent`. */
  accent?: MaybeFn<string | undefined>;
  /** Writes the accent back (`bind:accent`). @tr Vurguyu geri yazar (`bind:accent`). */
  setAccent?: ((v: string) => void) | undefined;
  /** The accent choices (theme tokens). @tr Vurgu seçenekleri (tema jetonları). */
  accents?: readonly string[] | undefined;
  /** "both" (default: side by side, a switch on a narrow screen), "edit" or "preview"; `bind:view`. @tr "both" (varsayılan: yan yana, dar ekranda bir anahtar), "edit" ya da "preview"; `bind:view`. */
  view?: MaybeFn<"both" | "edit" | "preview" | undefined>;
  /** Writes the view back (`bind:view`). @tr Görünümü geri yazar (`bind:view`). */
  setView?: ((v: "both" | "edit" | "preview") => void) | undefined;
  /** Paper of the preview (default "a4"). @tr Önizlemenin kâğıdı (varsayılan "a4"). */
  paper?: MaybeFn<PaperSize | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: CvBuilderLabels | undefined;
  /** false / "none": entries and templates change without motion (reduced motion does the same). @tr false / "none": girdiler ve şablonlar animasyonsuz değişir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const ACCENTS = ["brand-blue", "brand-green", "brand-purple", "brand-orange", "brand-pink", "neutral"];
/** An empty CV to start from. @tr Başlamak için boş bir özgeçmiş. */
export const emptyCv = (): CvData => ({ name: "", experience: [], education: [], skills: [], languages: [] });

/** `<CvBuilder bind:value={$cv} />`, `<CvBuilder value={cv} template="modern" accent="brand-green" view="preview" />` */
export function CvBuilder(props: CvBuilderProps): Element {
  const L = (): CvBuilderLabels => props.labels ?? {};
  const [cv, setCv] = model<CvData>(props, emptyCv(), "value");
  const [template, setTemplate] = model<CvTemplate>(props, "classic", "template");
  const [accent, setAccent] = model<string>(props, "brand-blue", "accent");
  const [view, setView] = model<"both" | "edit" | "preview">(props, "both", "view");
  const patch = (p: Partial<CvData>): void => setCv({ ...untrack(cv), ...p });
  const present = (): string => L().present ?? t`Present`;

  // ---- editor
  const field = (key: "name" | "title" | "email" | "phone" | "location" | "website", label: () => string, type = "text"): unknown =>
    h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, label), h(TextInput, { type, value: live(() => cv()[key] ?? ""), onChange: (v: string) => patch({ [key]: v }) }));
  const entries = (key: "experience" | "education"): Element => {
    const isJob = key === "experience";
    const update = (id: string, p: Partial<CvEntry>): void => patch({ [key]: untrack(cv)[key].map((e) => (e.id === id ? { ...e, ...p } : e)) });
    const entry = (e: () => CvEntry): Element => {
      const el = h("li", { class: "m-cv-entry" },
        h("div", { class: "m-cv-entry-row" },
          h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => (isJob ? L().role ?? t`Role` : L().degree ?? t`Degree`)), h(TextInput, { value: live(() => e().role), onChange: (v: string) => update(e().id, { role: v }) })),
          h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => (isJob ? L().org ?? t`Company` : L().school ?? t`School`)), h(TextInput, { value: live(() => e().org), onChange: (v: string) => update(e().id, { org: v }) }))),
        h("div", { class: "m-cv-entry-row is-dates" },
          h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().start ?? t`From`), h(TextInput, { value: live(() => e().start ?? ""), placeholder: "2022", onChange: (v: string) => update(e().id, { start: v }) })),
          h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().end ?? t`To`), h(TextInput, { value: live(() => e().end ?? ""), placeholder: present(), onChange: (v: string) => update(e().id, { end: v }) })),
          h(IconButton, { class: "m-cv-remove", size: "sm", icon: trash, label: () => L().remove?.(e().role || e().org) ?? t`Remove ${e().role || e().org || "—"}`, onClick: () => patch({ [key]: untrack(cv)[key].filter((x) => x.id !== e().id) }) })),
        h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().details ?? t`Details`), h(Textarea, { rows: 2, value: live(() => e().text ?? ""), onChange: (v: string) => update(e().id, { text: v }) }))) as HTMLElement;
      if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["translateY(-8px)", "none"] }, { duration: 240, easing: "out" }));
      return el;
    };
    return h("div", { class: "m-cv-entries" },
      h("ul", { class: "m-cv-entry-list" }, h(For, { each: () => cv()[key], key: "id", children: entry })),
      h(Button, { size: "sm", icon: plus, onClick: () => patch({ [key]: [...untrack(cv)[key], { id: uid("cv"), role: "", org: "" }] }) }, () => (isJob ? L().addJob ?? t`Add a job` : L().addSchool ?? t`Add a school`))) as Element;
  };
  const editor = (): Element => h("div", { class: "m-cv-editor" },
    h("div", { class: "m-cv-look" },
      h(Segmented, { size: "sm" as const, "aria-label": L().template ?? t`Template`, value: live(template), onChange: (v: CvTemplate | null) => { if (v) { setTemplate(v); fade(); } },
        get options() { return [{ value: "classic", label: L().classic ?? t`Classic` }, { value: "modern", label: L().modern ?? t`Modern` }, { value: "compact", label: L().compact ?? t`Compact` }]; } }),
      h("div", { class: "m-cv-accents", role: "radiogroup", "aria-label": () => L().accent ?? t`Accent colour` },
        ...(props.accents ?? ACCENTS).map((c) => h(Swatch, { color: c, size: "sm", shape: "circle", role: "radio", label: c, selected: () => accent() === c, mark: true, onClick: () => setAccent(c) })))),
    h(Disclosure, { open: true, title: () => L().you ?? t`About you` },
      h("div", { class: "m-cv-grid" },
        field("name", () => L().name ?? t`Full name`), field("title", () => L().title ?? t`Job title`),
        field("email", () => L().email ?? t`E-mail`, "email"), field("phone", () => L().phone ?? t`Phone`, "tel"),
        field("location", () => L().location ?? t`Location`), field("website", () => L().website ?? t`Website`, "url")),
      h("label", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().summary ?? t`Summary`), h(Textarea, { rows: 3, value: live(() => cv().summary ?? ""), onChange: (v: string) => patch({ summary: v }) }))),
    h(Disclosure, { open: true, title: () => L().experience ?? t`Experience` }, entries("experience")),
    h(Disclosure, { title: () => L().education ?? t`Education` }, entries("education")),
    h(Disclosure, { title: () => `${L().skills ?? t`Skills`} · ${L().languages ?? t`Languages`}` },
      h("div", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().skills ?? t`Skills`), h(TagInput, { "aria-label": L().skills ?? t`Skills`, value: live(() => cv().skills), onChange: (v: string[]) => patch({ skills: v }) })),
      h("div", { class: "m-cv-field" }, h("span", { class: "m-cv-label" }, () => L().languages ?? t`Languages`), h(TagInput, { "aria-label": L().languages ?? t`Languages`, value: live(() => cv().languages), onChange: (v: string[]) => patch({ languages: v }) })))) as Element;

  // ---- the paper
  const contact = (icon: Parameters<typeof svgIcon>[0], v: () => string | undefined): unknown => () => (v() ? h("li", { class: "m-cv-contact-item" }, svgIcon(icon, "m-svg"), h("span", {}, v)) : null);
  const contacts = (): Element => h("ul", { class: "m-cv-contact", "aria-label": L().contact ?? t`Contact` },
    contact(mail, () => cv().email), contact(phone, () => cv().phone), contact(mapPin, () => cv().location), contact(link, () => cv().website)) as Element;
  const block = (title: () => string, list: () => CvEntry[]): unknown => () => (list().length ? h("section", { class: "m-cv-sec" },
    h("h2", { class: "m-cv-h" }, title),
    ...list().map((e) => h("div", { class: "m-cv-item" },
      h("div", { class: "m-cv-item-head" }, h("strong", { class: "m-cv-role" }, e.role), e.org ? h("span", { class: "m-cv-org" }, e.org) : null,
        e.start || e.end ? h("span", { class: "m-cv-dates" }, `${e.start ?? ""} – ${e.end || present()}`) : null),
      e.text ? h("p", { class: "m-cv-text" }, e.text) : null))) : null);
  const tags = (title: () => string, list: () => string[]): unknown => () => (list().length ? h("section", { class: "m-cv-sec" }, h("h2", { class: "m-cv-h" }, title),
    h("ul", { class: "m-cv-tags" }, ...list().map((s) => h("li", { class: "m-cv-tag" }, s)))) : null);
  const sheet = h("div", { class: () => cx("m-cv-sheet", `is-${template()}`), style: () => ({ "--m-cv-c": `var(--m-${accent()})` }) },
    h("header", { class: "m-cv-top" },
      h("h1", { class: "m-cv-name" }, () => cv().name || L().name || t`Full name`),
      () => (cv().title ? h("p", { class: "m-cv-title" }, () => cv().title) : null),
      () => (template() === "modern" ? null : contacts())),
    h("div", { class: "m-cv-cols" },
      () => (template() === "modern" ? h("aside", { class: "m-cv-side" }, contacts(), tags(() => L().skills ?? t`Skills`, () => cv().skills), tags(() => L().languages ?? t`Languages`, () => cv().languages)) : null),
      h("div", { class: "m-cv-main" },
        () => (cv().summary ? h("section", { class: "m-cv-sec" }, h("h2", { class: "m-cv-h" }, () => L().summary ?? t`Summary`), h("p", { class: "m-cv-text" }, () => cv().summary)) : null),
        block(() => L().experience ?? t`Experience`, () => cv().experience),
        block(() => L().education ?? t`Education`, () => cv().education),
        () => (template() === "modern" ? null : [tags(() => L().skills ?? t`Skills`, () => cv().skills), tags(() => L().languages ?? t`Languages`, () => cv().languages)])))) as HTMLElement;
  const fade = (): void => { if (!still(props.motion)) queueMicrotask(() => play(sheet, { opacity: [0.3, 1], transform: ["scale(.985)", "none"] }, { duration: 260, easing: "out" })); };
  const preview = (): Element => h(PrintPreview, { class: "m-cv-print", get paper() { return val(props.paper) ?? "a4"; }, margins: "narrow", footer: false, get title() { return cv().name || t`CV`; }, get motion() { return val(props.motion); } }, sheet) as Element;

  return h("div", { class: () => cx("m-cv", `is-view-${view()}`, val(props.class)) },
    h(Segmented, { class: "m-cv-switch", size: "sm" as const, "aria-label": t`View`, value: live(() => (view() === "preview" ? "preview" : "edit")), onChange: (v: "edit" | "preview" | null) => { if (v) setView(v === "edit" ? "both" : "preview"); },
      get options() { return [{ value: "edit", label: L().edit ?? t`Edit` }, { value: "preview", label: L().preview ?? t`Preview` }]; } }),
    () => (view() === "preview" ? null : editor()),
    () => (view() === "edit" ? null : preview())) as Element;
}
