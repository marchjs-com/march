// CertificateMaker (march/events): participation certificates for everyone who came. One design (a classic double
// frame, a modern band or a minimal page; an accent colour; a seal), the words (title, the line before the name, the
// event, the date, a sentence, up to three signers) and the list of names, one per line. Each certificate is one
// landscape page in PrintPreview, so Print or "Save as PDF" makes them all at once; a verification QR code per person
// is optional (`verify`). Choosing a name in the list scrolls its page into view.
//
// READ prop names (bind), title, lead, event, date, text, signers, look (bind), accent (bind), verify, paper, controls, labels, motion
// STATE names, look, accent (local when not bound)
// DERIVE one page per name (page height from sheetSize)
// COMPOSE PrintPreview, QrCode, Segmented, Swatch, TextInput, Textarea
// ANIMATE the seal turns in, a style change fades the pages (play)
// FORMAT date
// TRANSLATE every text
import "./certificate-maker.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { star } from "../../../icons/glyphs/star.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { PrintPreview, sheetSize, type PaperSize } from "../../files/print-preview/index.ts";
import { QrCode } from "../../data/qr-code/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Someone who signs. @tr İmza atan biri. */
export interface CertificateSigner { name: string; title?: string | undefined }
/** The look of the page. @tr Sayfanın görünümü. */
export type CertificateStyle = "classic" | "modern" | "minimal";

/** Own texts. @tr Kendi metinler. */
export interface CertificateMakerLabels {
  names?: string | undefined;
  namesHint?: string | undefined;
  title?: string | undefined;
  event?: string | undefined;
  style?: string | undefined;
  classic?: string | undefined;
  modern?: string | undefined;
  minimal?: string | undefined;
  accent?: string | undefined;
  count?: ((n: number) => string) | undefined;
  verify?: ((name: string) => string) | undefined;
  page?: ((name: string) => string) | undefined;
}

export interface CertificateMakerProps {
  /** The names, one certificate each; `bind:names`. @tr Adlar, her birine bir sertifika; `bind:names`. */
  names?: MaybeFn<readonly string[] | undefined>;
  /** Writes the names back (`bind:names`). @tr Adları geri yazar (`bind:names`). */
  setNames?: ((v: string[]) => void) | undefined;
  /** The title (default "Certificate of participation"); `bind:title`. @tr Başlık (varsayılan "Katılım sertifikası"); `bind:title`. */
  title?: MaybeFn<string | undefined>;
  /** Writes the title back (`bind:title`). @tr Başlığı geri yazar (`bind:title`). */
  setTitle?: ((v: string) => void) | undefined;
  /** The line before the name (default "This is to certify that"). @tr Addan önceki satır (varsayılan "Bu belge ile"). */
  lead?: MaybeFn<string | undefined>;
  /** The event; `bind:event`. @tr Etkinlik; `bind:event`. */
  event?: MaybeFn<string | undefined>;
  /** Writes the event back (`bind:event`). @tr Etkinliği geri yazar (`bind:event`). */
  setEvent?: ((v: string) => void) | undefined;
  /** The date (ISO or a Date; default today). @tr Tarih (ISO ya da Date; varsayılan bugün). */
  date?: MaybeFn<string | Date | undefined>;
  /** A sentence under the event (hours, place, what was done). @tr Etkinliğin altında bir cümle (saat, yer, yapılan). */
  text?: MaybeFn<string | undefined>;
  /** Up to three signers. @tr En çok üç imzacı. */
  signers?: MaybeFn<readonly CertificateSigner[] | undefined>;
  /** "classic" (default), "modern" or "minimal"; `bind:look`. @tr "classic" (varsayılan), "modern" ya da "minimal"; `bind:look`. */
  look?: MaybeFn<CertificateStyle | undefined>;
  /** Writes the look back (`bind:look`). @tr Görünümü geri yazar (`bind:look`). */
  setLook?: ((v: CertificateStyle) => void) | undefined;
  /** Accent, a theme token (default "brand-gold"); `bind:accent`. @tr Vurgu, bir tema jetonu (varsayılan "brand-gold"); `bind:accent`. */
  accent?: MaybeFn<string | undefined>;
  /** Writes the accent back (`bind:accent`). @tr Vurguyu geri yazar (`bind:accent`). */
  setAccent?: ((v: string) => void) | undefined;
  /** The accent choices. @tr Vurgu seçenekleri. */
  accents?: readonly string[] | undefined;
  /** A verification link per name: a QR code in the corner. @tr Her ad için bir doğrulama bağlantısı: köşede QR kod. */
  verify?: ((name: string) => string) | undefined;
  /** Paper (default "a4", landscape). @tr Kâğıt (varsayılan "a4", yatay). */
  paper?: MaybeFn<PaperSize | undefined>;
  /** The controls (default true). @tr Denetimler (varsayılan true). */
  controls?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: CertificateMakerLabels | undefined;
  /** false / "none": no seal turn, no fade (reduced motion does the same). @tr false / "none": mühür dönmez, solma olmaz (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const ACCENTS = ["brand-gold", "brand-blue", "brand-green", "brand-purple", "brand-orange", "neutral"];

/** `<CertificateMaker event="March workshop" bind:names={$names} signers={[{ name: "Ayşe Yılmaz", title: "Host" }]} />` */
export function CertificateMaker(props: CertificateMakerProps): Element {
  const L = (): CertificateMakerLabels => props.labels ?? {};
  const [names, setNames] = model<readonly string[]>(props, ["Ayşe Yılmaz", "Mert Kaya"], "names");
  const [title, setTitle] = model<string>(props, untrack(() => t`Certificate of participation`), "title");
  const [event, setEvent] = model<string>(props, "March workshop", "event");
  const [look, setLook] = model<CertificateStyle>(props, "classic", "look");
  const [accent, setAccent] = model<string>(props, "brand-gold", "accent");
  const paper = (): PaperSize => val(props.paper) ?? "a4";
  const pageH = computed(() => sheetSize(paper(), "landscape", "narrow").height - 2 * sheetSize(paper(), "landscape", "narrow").margin);
  const dateText = computed(() => { const d = val(props.date) ?? new Date(); const v = d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T12:00:00`); return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", year: "numeric" }).format(v); });

  const page = (name: string): Element => h("article", { class: () => cx("m-cert-page", `is-${look()}`), "aria-label": L().page?.(name) ?? t`Certificate for ${name}`,
    style: () => ({ blockSize: `${pageH()}px`, "--m-cert-c": `var(--m-${accent()})` }) },
    h("div", { class: "m-cert-frame" },
      h("span", { class: "m-cert-seal", "aria-hidden": "true" }, svgIcon(star, "m-svg")),
      h("p", { class: "m-cert-title" }, title),
      h("p", { class: "m-cert-lead" }, () => val(props.lead) ?? t`This is to certify that`),
      h("p", { class: "m-cert-name" }, name),
      h("p", { class: "m-cert-event" }, () => t`took part in ${event()}`),
      () => (val(props.text) ? h("p", { class: "m-cert-text" }, () => val(props.text)) : null),
      h("p", { class: "m-cert-date" }, dateText),
      () => { const s = (val(props.signers) ?? []).slice(0, 3); return s.length ? h("div", { class: "m-cert-signers" }, ...s.map((x) => h("div", { class: "m-cert-signer" }, h("span", { class: "m-cert-line" }), h("strong", {}, x.name), x.title ? h("span", {}, x.title) : null))) : null; },
      props.verify ? h(QrCode, { class: "m-cert-qr", value: props.verify(name), size: 72, margin: 1, motion: false, appear: false, label: L().verify?.(name) ?? t`Verify the certificate of ${name}` }) : null)) as Element;
  const flow = h("div", { class: "m-cert-flow" }, () => names().map(page)) as HTMLElement;
  const fade = (): void => { if (!still(props.motion)) queueMicrotask(() => play(flow, { opacity: [0.35, 1] }, { duration: 260 })); };
  if (!still(props.motion)) queueMicrotask(() => { for (const s of flow.querySelectorAll(".m-cert-seal")) play(s, { transform: ["rotate(-120deg) scale(.5)", "none"], opacity: [0, 1] }, { duration: 700, easing: "spring" }); });

  const controls = (): unknown => h("div", { class: "m-cert-controls" },
    h("div", { class: "m-cert-grid" },
      h("label", { class: "m-cert-field" }, h("span", { class: "m-cert-cap" }, () => L().title ?? t`Title`), h(TextInput, { value: live(title), onChange: (v: string) => setTitle(v) })),
      h("label", { class: "m-cert-field" }, h("span", { class: "m-cert-cap" }, () => L().event ?? t`Event`), h(TextInput, { value: live(event), onChange: (v: string) => setEvent(v) }))),
    h("div", { class: "m-cert-row" },
      h(Segmented, { size: "sm" as const, "aria-label": L().style ?? t`Style`, value: live(look), onChange: (v: CertificateStyle | null) => { if (v) { setLook(v); fade(); } },
        get options() { return [{ value: "classic", label: L().classic ?? t`Classic` }, { value: "modern", label: L().modern ?? t`Modern` }, { value: "minimal", label: L().minimal ?? t`Minimal` }]; } }),
      h("div", { class: "m-cert-accents", role: "radiogroup", "aria-label": () => L().accent ?? t`Accent colour` },
        ...(props.accents ?? ACCENTS).map((c) => h(Swatch, { color: c, size: "sm", shape: "circle", role: "radio", label: c, selected: () => accent() === c, mark: true, onClick: () => setAccent(c) })))),
    h("label", { class: "m-cert-field" }, h("span", { class: "m-cert-cap" }, () => `${L().names ?? t`Names`} · ${L().count?.(names().length) ?? t`${names().length} certificates`}`),
      h(Textarea, { rows: 5, value: live(() => names().join("\n")), placeholder: L().namesHint ?? t`One name per line`, onChange: (v: string) => setNames(v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) })));

  return h("div", { class: () => cx("m-cert", val(props.class)) },
    () => (val(props.controls) === false ? null : controls()),
    h(PrintPreview, { class: "m-cert-print", get paper() { return paper(); }, orientation: "landscape", margins: "narrow", footer: false, get title() { return `${title()} · ${event()}`; }, get motion() { return val(props.motion); } }, flow)) as Element;
}
