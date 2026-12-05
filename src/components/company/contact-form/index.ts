// ContactForm (march/company): "Get in touch" with the office beside it. The form: name, e-mail, an optional phone, a
// topic (ChoicePicker), the message and the privacy consent, each checked when sent (errors under the fields, the first
// wrong field focused). Sending runs onSubmit (a promise: the button spins, a failure shows an Alert, success turns the
// form into a thank-you with a drawn check). Beside it: a MapView with the office marker (your tiles through `map`; the
// map draws no outside tiles by itself, so it works under a strict CSP), the address, the hours and direct links.
//
// READ prop onSubmit, topics, location, address, hours, phone, email, map, phoneField, consent, labels, motion
// STATE values, errors, busy, sent, failure
// VALIDATE required, e-mail, message length, consent
// COMPOSE Field, TextInput, Textarea, ChoicePicker, Checkbox, Button, Alert, CheckMark, MapView
// ANIMATE the thank-you pops in, the check draws (CheckMark), a wrong field shakes (play)
// EMIT onSubmit
// TRANSLATE every text
import "./contact-form.css";
import { signal, untrack, getOwner, runWithOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { errorText } from "../../../ui/format.ts";
import { send } from "../../../icons/glyphs/send.ts";
import { phone as phoneIcon } from "../../../icons/glyphs/phone.ts";
import { mail } from "../../../icons/glyphs/mail.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { clock } from "../../../icons/glyphs/clock.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { Field } from "../../../forms/field.ts";
import { TextInput, EmailInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import type { MapViewProps } from "../../location/map-view/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

// MapView is a lazy part: the form is drawn at once and the map follows (only when a location is given), so the
// entry does not carry the map engine; it is drawn under the owner of its place, so it is disposed with it.
const lazyMap = (p: Record<string, unknown>): HTMLElement => {
  const box = h("div", { class: "m-contact-mapbox" }) as HTMLElement;
  const owner = getOwner();
  void import("../../location/map-view/index.ts").then((m) => { box.append(runWithOwner(owner, () => h(m.MapView, p as never)) as Node); });
  return box;
};

/** What the form sends. @tr Formun gönderdiği. */
export interface ContactMessage { name: string; email: string; phone?: string | undefined; topic?: string | undefined; message: string }

/** Own texts. @tr Kendi metinler. */
export interface ContactFormLabels {
  title?: string | undefined;
  name?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  topic?: string | undefined;
  message?: string | undefined;
  consent?: string | undefined;
  send?: string | undefined;
  required?: string | undefined;
  badEmail?: string | undefined;
  short?: ((min: number) => string) | undefined;
  needConsent?: string | undefined;
  failed?: string | undefined;
  thanks?: string | undefined;
  thanksText?: string | undefined;
  again?: string | undefined;
  visit?: string | undefined;
}

export interface ContactFormProps {
  /** Sends the message (a promise: busy until it settles; a rejection shows its message). @tr Mesajı gönderir (bir promise: bitene dek meşgul; reddedilirse mesajını gösterir). */
  onSubmit?: ((m: ContactMessage) => unknown) | undefined;
  /** Topics to choose from (none: no topic field). @tr Seçilecek konular (yoksa konu alanı olmaz). */
  topics?: MaybeFn<readonly string[] | undefined>;
  /** The office on the map `{ lng, lat, label }` (none: no map). @tr Haritadaki ofis `{ lng, lat, label }` (yoksa harita olmaz). */
  location?: MaybeFn<{ lng: number; lat: number; label?: string | undefined } | undefined>;
  /** Address lines. @tr Adres satırları. */
  address?: MaybeFn<readonly string[] | undefined>;
  /** Opening hours lines. @tr Çalışma saatleri satırları. */
  hours?: MaybeFn<readonly string[] | undefined>;
  /** A phone number to call. @tr Aranacak telefon numarası. */
  phone?: MaybeFn<string | undefined>;
  /** An address to write to. @tr Yazılacak e-posta adresi. */
  email?: MaybeFn<string | undefined>;
  /** MapView props for the map (tiles, renderTile, attribution, zoom…). @tr Harita için MapView özellikleri (tiles, renderTile, attribution, zoom…). */
  map?: Partial<MapViewProps> | undefined;
  /** The phone field (default false). @tr Telefon alanı (varsayılan false). */
  phoneField?: MaybeFn<boolean | undefined>;
  /** The consent checkbox text (false: none; default a short privacy line). @tr Onay kutusu metni (false: yok; varsayılan kısa bir gizlilik satırı). */
  consent?: MaybeFn<string | false | undefined>;
  /** Shortest message (default 10 characters). @tr En kısa mesaj (varsayılan 10 karakter). */
  minLength?: number | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ContactFormLabels | undefined;
  /** false / "none": no pop, no shake (reduced motion does the same). @tr false / "none": açılma ve sallanma yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** `<ContactForm onSubmit={(m) => api.contact(m)} location={{ lng: 29.0, lat: 41.04, label: "HADİ" }} address={["Kadıköy", "İstanbul"]} />` */
export function ContactForm(props: ContactFormProps): Element {
  const L = (): ContactFormLabels => props.labels ?? {};
  const v = signal<ContactMessage & { consent: boolean }>({ name: "", email: "", phone: "", topic: "", message: "", consent: false });
  const errors = signal<Partial<Record<"name" | "email" | "message" | "consent", string>>>({});
  const busy = signal(false), sent = signal(false), failure = signal<string | null>(null);
  const set = (k: keyof ContactMessage | "consent", x: unknown): void => { v.set({ ...untrack(v), [k]: x }); if (untrack(errors)[k as "name"]) errors.set({ ...untrack(errors), [k]: undefined }); };
  const min = props.minLength ?? 10;
  const ids = { name: uid("m-contact"), email: uid("m-contact"), phone: uid("m-contact"), message: uid("m-contact") };
  const consentText = (): string | false => { const c = val(props.consent); return c === false ? false : c ?? L().consent ?? t`I agree that my details are used to answer this message.`; };

  const check = (): boolean => {
    const x = untrack(v), e: Partial<Record<"name" | "email" | "message" | "consent", string>> = {};
    if (!x.name.trim()) e.name = L().required ?? t`Please fill this in.`;
    if (!x.email.trim()) e.email = L().required ?? t`Please fill this in.`; else if (!EMAIL.test(x.email.trim())) e.email = L().badEmail ?? t`This does not look like an e-mail address.`;
    if (x.message.trim().length < min) e.message = L().short?.(min) ?? t`Write at least ${min} characters.`;
    if (consentText() !== false && !x.consent) e.consent = L().needConsent ?? t`Please agree so we can answer.`;
    errors.set(e);
    const first = (["name", "email", "message"] as const).find((k) => e[k]);
    if (first) { const el = root.querySelector<HTMLElement>(`#${ids[first]}`); el?.focus(); if (el && !still(props.motion)) play(el, { transform: ["translateX(0)", "translateX(-5px)", "translateX(5px)", "none"] }, { duration: 300 }); }
    return !Object.keys(e).length;
  };
  const submit = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (untrack(busy) || !check()) return;
    busy.set(true); failure.set(null);
    try {
      const x = untrack(v);
      await props.onSubmit?.({ name: x.name.trim(), email: x.email.trim(), ...(x.phone ? { phone: x.phone } : {}), ...(x.topic ? { topic: x.topic } : {}), message: x.message.trim() });
      sent.set(true);
    } catch (err) { failure.set(errorText(err)); } finally { busy.set(false); }
  };

  const form = (): Element => h("form", { class: "m-contact-form", novalidate: true, onSubmit: (e: Event) => void submit(e) },
    h("h2", { class: "m-contact-title" }, () => L().title ?? t`Get in touch`),
    h("div", { class: "m-contact-pair" },
      h(Field, { id: ids.name, label: () => L().name ?? t`Your name`, required: true, get error() { return errors().name ?? null; } }, h(TextInput, { id: ids.name, autocomplete: "name", value: live(() => v().name), invalid: live(() => !!errors().name), onChange: (x: string) => set("name", x) })),
      h(Field, { id: ids.email, label: () => L().email ?? t`E-mail`, required: true, get error() { return errors().email ?? null; } }, h(EmailInput, { id: ids.email, value: live(() => v().email), invalid: live(() => !!errors().email), onChange: (x: string) => set("email", x) }))),
    () => (val(props.phoneField) ? h(Field, { id: ids.phone, label: () => L().phone ?? t`Phone (optional)` }, h(TextInput, { id: ids.phone, type: "tel", autocomplete: "tel", value: live(() => v().phone ?? ""), onChange: (x: string) => set("phone", x) })) : null),
    () => (val(props.topics)?.length ? h(Field, { label: () => L().topic ?? t`Topic`, group: true }, h(ChoicePicker, { value: live(() => v().topic ?? ""), onChange: (x: string | null) => set("topic", x ?? ""), get options() { return val(props.topics) ?? []; } })) : null),
    h(Field, { id: ids.message, label: () => L().message ?? t`Message`, required: true, get error() { return errors().message ?? null; } }, h(Textarea, { id: ids.message, rows: 5, value: live(() => v().message), invalid: live(() => !!errors().message), onChange: (x: string) => set("message", x) })),
    () => { const c = consentText(); return c === false ? null : h("div", { class: "m-contact-consent" }, h(Checkbox, { value: live(() => v().consent), setValue: (x: boolean | null) => set("consent", !!x), label: c, invalid: live(() => !!errors().consent) }),
      () => (errors().consent ? h("p", { class: "m-contact-err", role: "alert" }, errors().consent) : null)); },
    () => (failure() ? h(Alert, { tone: "danger", title: L().failed ?? t`The message could not be sent.` }, failure()) : null),
    h(Button, { type: "submit", variant: "primary", icon: send, loading: busy }, () => L().send ?? t`Send message`)) as Element;
  const thanks = (): Element => {
    const el = h("div", { class: "m-contact-thanks", role: "status" },
      h(CheckMark, { value: true, variant: "solid", size: "lg", label: false, motion: still(props.motion) ? "none" : "draw" }),
      h("h2", { class: "m-contact-title" }, () => L().thanks ?? t`Thank you!`),
      h("p", {}, () => L().thanksText ?? t`Your message is on its way. We usually answer within a working day.`),
      h(Button, { onClick: () => { v.set({ name: "", email: "", phone: "", topic: "", message: "", consent: false }); sent.set(false); } }, () => L().again ?? t`Send another message`)) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["scale(.96)", "none"] }, { duration: 300, easing: "out" }));
    return el;
  };
  const place = (): unknown => {
    const loc = val(props.location), addr = val(props.address) ?? [], hrs = val(props.hours) ?? [];
    if (!loc && !addr.length && !hrs.length && !val(props.phone) && !val(props.email)) return null;
    return h("aside", { class: "m-contact-side", "aria-label": () => L().visit ?? t`Visit us` },
      loc ? lazyMap({ class: "m-contact-map", center: [loc.lng, loc.lat], zoom: 15, height: "16rem", interactive: true, ...(props.map ?? {}),
        markers: [{ id: "office", lng: loc.lng, lat: loc.lat, label: loc.label ?? t`Our office`, selected: true }] }) : null,
      addr.length ? h("p", { class: "m-contact-line" }, svgIcon(mapPin, "m-svg"), h("span", {}, ...addr.flatMap((a, i) => (i ? [h("br"), a] : [a])))) : null,
      hrs.length ? h("p", { class: "m-contact-line" }, svgIcon(clock, "m-svg"), h("span", {}, ...hrs.flatMap((a, i) => (i ? [h("br"), a] : [a])))) : null,
      h("div", { class: "m-contact-links" },
        val(props.phone) ? h(Button, { size: "sm", variant: "ghost", icon: phoneIcon, href: `tel:${String(val(props.phone)).replace(/[^\d+]/g, "")}` }, val(props.phone)) : null,
        val(props.email) ? h(Button, { size: "sm", variant: "ghost", icon: mail, href: `mailto:${val(props.email)}` }, val(props.email)) : null));
  };

  const root: HTMLElement = h("section", { class: () => cx("m-contact", val(props.class)) },
    h("div", { class: "m-contact-main" }, () => (sent() ? thanks() : form())),
    place) as HTMLElement;
  return root;
}
