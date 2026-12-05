// PressKit (march/company): everything a journalist needs on one page. The logos on the background they are made for
// (light, dark, colour) with a download per format; the brand colours as swatches whose code is copied on a press; the
// typefaces; the boilerplate ("About us") in a short and a long version with a copy button; key facts (KeyValue);
// photos; the press contact; and one "Download everything" button. Sections fade up as they come into view.
//
// READ prop name, logos, colors, fonts, about, facts, photos, contact, download, labels, motion
// COMPOSE Button (downloads), CopyButton, Swatch, KeyValue, Picture, Segmented (short / long), Avatar (contact)
// STATE about length (short / long)
// ANIMATE sections rise in when visible (play on whenVisible)
// TRANSLATE every text
import "./press-kit.css";
import { signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { phone } from "../../../icons/glyphs/phone.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { KeyValue } from "../../data/key-value/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A logo and its files. @tr Bir logo ve dosyaları. */
export interface PressLogo { name: string; src: string; background?: "light" | "dark" | "brand" | undefined; files?: readonly { label: string; href: string }[] | undefined }
/** A brand colour: a theme token or a CSS colour, and the codes to copy. @tr Bir marka rengi: tema jetonu ya da CSS rengi ve kopyalanacak kodlar. */
export interface PressColor { name: string; color: string; codes?: readonly string[] | undefined }
/** A photo with its file. @tr Dosyasıyla bir fotoğraf. */
export interface PressPhoto { src: string; alt: string; href?: string | undefined; credit?: string | undefined }
/** The press contact. @tr Basın iletişimi. */
export interface PressContact { name: string; role?: string | undefined; email?: string | undefined; phone?: string | undefined; photo?: string | undefined }

/** Own texts. @tr Kendi metinler. */
export interface PressKitLabels {
  title?: ((name: string) => string) | undefined;
  logos?: string | undefined;
  colors?: string | undefined;
  fonts?: string | undefined;
  about?: string | undefined;
  short?: string | undefined;
  long?: string | undefined;
  copy?: string | undefined;
  facts?: string | undefined;
  photos?: string | undefined;
  contact?: string | undefined;
  all?: string | undefined;
}

export interface PressKitProps {
  /** The company or product name. @tr Şirket ya da ürün adı. */
  name: MaybeFn<string>;
  /** The logos. @tr Logolar. */
  logos?: MaybeFn<readonly PressLogo[] | undefined>;
  /** The brand colours. @tr Marka renkleri. */
  colors?: MaybeFn<readonly PressColor[] | undefined>;
  /** The typefaces (names, shown in themselves). @tr Yazı tipleri (adlar, kendi yazı tipleriyle gösterilir). */
  fonts?: MaybeFn<readonly string[] | undefined>;
  /** The boilerplate: one text, or a short and a long one. @tr Tanıtım metni: tek bir metin ya da kısa ve uzun. */
  about?: MaybeFn<string | { short: string; long: string } | undefined>;
  /** Key facts (founded, people, cities…). @tr Temel bilgiler (kuruluş, çalışan, şehir…). */
  facts?: MaybeFn<readonly { label: string; value: unknown }[] | undefined>;
  /** Photos to use. @tr Kullanılabilecek fotoğraflar. */
  photos?: MaybeFn<readonly PressPhoto[] | undefined>;
  /** The press contact. @tr Basın iletişimi. */
  contact?: MaybeFn<PressContact | undefined>;
  /** The address of the whole kit (a zip). @tr Bütün kitin adresi (bir zip). */
  download?: MaybeFn<string | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: PressKitLabels | undefined;
  /** false / "none": sections appear without rising (reduced motion does the same). @tr false / "none": bölümler yükselmeden gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<PressKit name="HADİ" logos={logos} colors={colors} about={{ short, long }} contact={press} download="/press/hadi-kit.zip" />` */
export function PressKit(props: PressKitProps): Element {
  const L = (): PressKitLabels => props.labels ?? {};
  const length = signal<"short" | "long">("short");
  const rise = (el: HTMLElement): HTMLElement => {
    let done = false;
    if (!still(props.motion)) whenVisible(el, (seen) => { if (seen && !done) { done = true; play(el, { opacity: [0, 1], transform: ["translateY(14px)", "none"] }, { duration: 420, easing: "out" }); } });
    return el;
  };
  const section = (cls: string, title: () => string, ...body: unknown[]): HTMLElement => rise(h("section", { class: cx("m-press-sec", cls) }, h("h3", { class: "m-press-h" }, title), ...body) as HTMLElement);
  const aboutText = (): string => { const a = val(props.about); return !a ? "" : typeof a === "string" ? a : a[length()]; };

  return h("article", { class: () => cx("m-press", val(props.class)) },
    h("header", { class: "m-press-top" },
      h("h2", { class: "m-press-title" }, () => L().title?.(val(props.name)) ?? t`${val(props.name)} press kit`),
      () => (val(props.download) ? h(Button, { variant: "primary", icon: download, href: val(props.download) as ButtonHref, download: "" }, () => L().all ?? t`Download everything`) : null)),
    () => (val(props.logos)?.length ? section("is-logos", () => L().logos ?? t`Logos`, h("ul", { class: "m-press-logos" }, ...val(props.logos)!.map((l) => h("li", { class: cx("m-press-logo", `is-${l.background ?? "light"}`) },
      h("div", { class: "m-press-logo-stage" }, h(Picture, { src: l.src, alt: l.name, fit: "contain" })),
      h("div", { class: "m-press-logo-foot" }, h("span", { class: "m-press-logo-name" }, l.name),
        h("span", { class: "m-press-files" }, ...(l.files ?? []).map((f) => h(Button, { size: "sm", variant: "ghost", icon: download, href: f.href as ButtonHref, download: "" }, f.label)))))))) : null),
    () => (val(props.colors)?.length ? section("is-colors", () => L().colors ?? t`Colours`, h("ul", { class: "m-press-colors" }, ...val(props.colors)!.map((c) => h("li", { class: "m-press-color" },
      h(Swatch, { color: c.color, size: "lg", shape: "square", checker: false, label: c.name }),
      h("strong", { class: "m-press-color-name" }, c.name),
      h("span", { class: "m-press-codes" }, ...(c.codes ?? [c.color]).map((code) => h(CopyButton, { class: "m-press-code", text: code, label: code }))))))) : null),
    () => (val(props.fonts)?.length ? section("is-fonts", () => L().fonts ?? t`Typefaces`, h("ul", { class: "m-press-fonts" }, ...val(props.fonts)!.map((f) => h("li", { class: "m-press-font", style: { fontFamily: `"${f}", var(--m-font)` } }, h("span", { class: "m-press-font-aa", "aria-hidden": "true" }, "Aa"), h("span", {}, f))))) : null),
    () => (val(props.about) ? section("is-about", () => L().about ?? t`About`,
      typeof val(props.about) === "string" ? null : h(Segmented, { size: "sm" as const, "aria-label": L().about ?? t`About`, value: live(length), onChange: (v: "short" | "long" | null) => { if (v) length.set(v); },
        get options() { return [{ value: "short", label: L().short ?? t`Short` }, { value: "long", label: L().long ?? t`Long` }]; } }),
      h("p", { class: "m-press-about" }, aboutText),
      h(CopyButton, { text: aboutText, label: () => L().copy ?? t`Copy text` })) : null),
    () => (val(props.facts)?.length ? section("is-facts", () => L().facts ?? t`Facts`, h(KeyValue, { columns: 2, get items() { return val(props.facts) ?? []; } })) : null),
    () => (val(props.photos)?.length ? section("is-photos", () => L().photos ?? t`Photos`, h("ul", { class: "m-press-photos" }, ...val(props.photos)!.map((p) => h("li", { class: "m-press-photo" },
      h(Picture, { src: p.src, alt: p.alt, fit: "cover" }), h("div", { class: "m-press-photo-foot" }, p.credit ? h("span", { class: "m-press-credit" }, p.credit) : h("span"),
        p.href ? h(Button, { size: "sm", variant: "ghost", icon: download, href: p.href as ButtonHref, download: "" }, t`Download`) : null))))) : null),
    () => { const c = val(props.contact); return c ? section("is-contact", () => L().contact ?? t`Press contact`, h("div", { class: "m-press-contact" },
      h(Avatar, { size: "lg", name: c.name, src: c.photo, decorative: true }),
      h("div", { class: "m-press-who" }, h("strong", {}, c.name), c.role ? h("span", {}, c.role) : null,
        h("span", { class: "m-press-reach" },
          c.email ? h(Button, { size: "sm", variant: "ghost", icon: mail, href: `mailto:${c.email}` }, c.email) : null,
          c.phone ? h(Button, { size: "sm", variant: "ghost", icon: phone, href: `tel:${c.phone.replace(/[^\d+]/g, "")}` }, c.phone) : null)))) : null; }) as Element;
}
