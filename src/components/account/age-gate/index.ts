// AgeGate (march/account): an age check in front of content (alcohol, games with an age rating, mature media). People
// give their date of birth (three fields in the locale's order, or a DatePicker) or simply answer "Are you 18 or
// older?"; the age is computed against the injected `now` clock (a 29 February birthday counts from 1 March in other
// years). Old enough: the content is shown and onPass is called; too young: a blocked message with an exit hook.
// The pass can be remembered through the storage manager (local or session, with an expiry); the date of birth itself
// is never stored nor handed to the app unless `keepBirthDate` asks for it.
import "./age-gate.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { isoOf, utcDate, fromUtc, isIso, dateFormat, ymd, type IsoDate } from "../../../core/date.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { storage } from "../../../managers/storage/index.ts";
import { Button } from "../../actions/button/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { DatePicker } from "../../forms/date-picker/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { shieldCheck } from "../../../icons/glyphs/shieldCheck.ts";
import { ban } from "../../../icons/glyphs/ban.ts";
import type { IconProp } from "../../../icons/types.ts";
import { nowMs, swapIn, type Clock, type PrivacyMotion } from "../privacy-kit.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What onPass / onBlock receive: the age (none in the yes / no mode) and, only with `keepBirthDate`, the date. */
export interface AgeResult { age?: number | undefined; birthDate?: IsoDate | undefined }

/** Own texts (functions where the age goes in). */
export interface AgeGateLabels {
  /** The heading (default "Age check"). */
  title?: string | undefined;
  /** The line under it (default "This content is for people 18 and older. Enter your date of birth."). */
  lead?: ((minAge: number) => string) | undefined;
  /** The yes / no question (default "Are you 18 or older?"). */
  question?: ((minAge: number) => string) | undefined;
  /** The group of the date (default "Date of birth"). */
  birthDate?: string | undefined;
  /** The three fields (default "Day", "Month", "Year"). */
  day?: string | undefined;
  month?: string | undefined;
  year?: string | undefined;
  /** The continue button (default "Continue"). */
  submit?: string | undefined;
  /** The yes / no buttons (default "Yes, I am" / "No"). */
  yes?: string | undefined;
  no?: string | undefined;
  /** The privacy line (default "We don't store your date of birth."). */
  privacy?: string | undefined;
  /** Errors: missing, not a real date, in the future. */
  missing?: string | undefined;
  invalid?: string | undefined;
  future?: string | undefined;
  /** Blocked: the title and the message. */
  blocked?: string | undefined;
  blockedLead?: ((minAge: number) => string) | undefined;
  /** Blocked: the exit and the retry button (default "Leave" / "I entered it wrong"). */
  exit?: string | undefined;
  retry?: string | undefined;
}

export interface AgeGateProps {
  /** The youngest age allowed (default 18). @tr İzin verilen en küçük yaş (varsayılan 18). */
  minAge?: number | undefined;
  /** "fields" (default: day, month, year in the locale's order), "picker" (a DatePicker) or "confirm" (a yes / no question). @tr "fields" (varsayılan: dilin sırasıyla gün, ay, yıl), "picker" (DatePicker) ya da "confirm" (evet / hayır sorusu). */
  mode?: MaybeFn<"fields" | "picker" | "confirm" | undefined>;
  /** The clock (`() => Date | ms`, default the real time) the age is computed against; tests pass a fixed date. @tr Yaşın hesaplandığı saat (`() => Date | ms`, varsayılan gerçek zaman); testler sabit tarih verir. */
  now?: Clock | undefined;
  /** Remember a pass (storage manager): `true` / "local" across visits, "session" for this tab (default off). @tr Geçişi hatırla (depolama yöneticisi): `true` / "local" ziyaretler boyunca, "session" bu sekme için (varsayılan kapalı). */
  remember?: boolean | "local" | "session" | undefined;
  /** How long a remembered pass lasts: ms or "30d" (default no expiry). @tr Hatırlanan geçişin süresi: ms ya da "30d" (varsayılan süresiz). */
  rememberFor?: number | string | undefined;
  /** The storage key of the remembered pass (default "age-gate"). @tr Hatırlanan geçişin depolama anahtarı (varsayılan "age-gate"). */
  storageKey?: string | undefined;
  /** Hand the date of birth to onPass and store it with a remembered pass (default false: it never leaves the fields). @tr Doğum tarihini onPass'e ver ve hatırlanan geçişle sakla (varsayılan false: alanlardan hiç çıkmaz). */
  keepBirthDate?: boolean | undefined;
  /** Called when the person is old enough: `({ age, birthDate? })`. @tr Kişi yeterince büyükse çağrılır: `({ age, birthDate? })`. */
  onPass?: ((result: AgeResult) => unknown) | undefined;
  /** Called when the person is too young: `({ age })`. @tr Kişi çok küçükse çağrılır: `({ age })`. */
  onBlock?: ((result: AgeResult) => unknown) | undefined;
  /** The exit of the blocked state ("Leave": back, or a safe page); without it there is no exit button. @tr Engel durumunun çıkışı ("Ayrıl": geri ya da güvenli bir sayfa); verilmezse çıkış düğmesi yok. */
  onExit?: (() => unknown) | undefined;
  /** The blocked state offers "I entered it wrong" (default false). @tr Engel durumu "Yanlış girdim" seçeneği sunar (varsayılan false). */
  retry?: boolean | undefined;
  /** Locale of the field order and the dates (default the app locale). @tr Alan sırası ve tarihlerin dili (varsayılan uygulamanın dili). */
  locale?: string | undefined;
  /** Own heading content (replaces the title text). @tr Kendi başlık içeriğin (başlık metninin yerine). */
  title?: unknown;
  /** Own blocked content (replaces the blocked title and message). @tr Kendi engel içeriğin (engel başlığı ve mesajının yerine). */
  blockedContent?: unknown;
  /** The content behind the gate, shown once passed. @tr Kapının arkasındaki içerik; geçince gösterilir. */
  children?: unknown;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: AgeGateLabels | undefined;
  /** Own icons: `gate` (the check), `blocked`; `false` hides one. @tr Kendi ikonların: `gate` (denetim), `blocked`; `false` gizler. */
  icons?: { gate?: IconProp; blocked?: IconProp } | undefined;
  /** How the next state comes in: "rise" (default), "fade", "none" / false or `(el, state) => playback`. @tr Sonraki durumun gelişi: "rise" (varsayılan), "fade", "none" / false ya da `(el, state) => playback`. */
  motion?: MaybeFn<PrivacyMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** Whole years from `birth` (ISO) to `on` (local date). A 29 February birthday counts from 1 March in other years. */
export function ageOn(birth: IsoDate, on: Date): number {
  const [y, m, d] = ymd(birth);
  const ny = on.getFullYear(), nm = on.getMonth() + 1, nd = on.getDate();
  return ny - y - (nm < m || (nm === m && nd < d) ? 1 : 0);
}

/** The order of day, month and year in a locale ("tr": day month year, "en-US": month day year). */
export function fieldOrder(loc: string): ("day" | "month" | "year")[] {
  return dateFormat(loc, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(Date.UTC(2001, 1, 3)))
    .map((p) => p.type).filter((x): x is "day" | "month" | "year" => x === "day" || x === "month" || x === "year");
}

type State = "ask" | "passed" | "blocked";
interface Stored { passed: true; minAge: number; birthDate?: IsoDate }

/**
 * An age check before content: `<AgeGate minAge={18} remember onExit={() => history.back()}>…content…</AgeGate>`.
 */
export function AgeGate(props: AgeGateProps): Element {
  const L = (): AgeGateLabels => props.labels ?? {};
  const min = (): number => props.minAge ?? 18;
  const loc = (): string => props.locale ?? locale();
  const mode = (): string => val(props.mode) ?? "fields";
  const area = (): "local" | "session" | null => (props.remember === "session" ? "session" : props.remember ? "local" : null);
  const key = props.storageKey ?? "age-gate";
  // a remembered pass for this age (or a stricter one) opens the gate at once
  const stored = untrack(() => { const a = area(); const s = a ? storage()[a].getSync<Stored>(key) : undefined; return s?.passed && s.minAge >= min() ? s : null; });
  const state = signal<State>(stored ? "passed" : "ask");
  const parts = { day: signal(""), month: signal(""), year: signal("") };
  const picked = signal<IsoDate | null>(null);
  const error = signal<string | null>(null);
  const said = signal("");
  const ids = { title: uid("m-age-title"), error: uid("m-age-error") };
  const inputs: Partial<Record<"day" | "month" | "year", HTMLInputElement>> = {};

  // the typed date as ISO, or the reason it is not one
  const typedDate = (): IsoDate | "missing" | "invalid" => {
    if (mode() === "picker") return picked() ?? "missing";
    const d = +parts.day(), m = +parts.month(), y = +parts.year();
    if (!parts.day() || !parts.month() || parts.year().length < 4) return "missing";
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1)) return "invalid";
    const iso = isoOf(y, m, d);
    return fromUtc(utcDate(iso)) === iso ? iso : "invalid";
  };
  const decide = (ok: boolean, age?: number, birth?: IsoDate): void => {
    const result: AgeResult = { age, ...(props.keepBirthDate && birth ? { birthDate: birth } : {}) };
    if (ok) {
      const a = area();
      if (a) storage()[a].setSync(key, { passed: true, minAge: min(), ...(result.birthDate ? { birthDate: result.birthDate } : {}) } satisfies Stored, props.rememberFor == null ? undefined : { ttl: props.rememberFor });
      state.set("passed");
      props.onPass?.(result);
    } else {
      state.set("blocked");
      said.set(L().blocked ?? t`Sorry, you can't view this`);
      props.onBlock?.({ age });
    }
  };
  const submit = (): void => {
    const v = typedDate();
    if (v === "missing" || v === "invalid") { error.set(v === "missing" ? L().missing ?? t`Enter your full date of birth.` : L().invalid ?? t`That is not a real date.`); return; }
    const on = new Date(nowMs(props.now));
    const age = ageOn(v, on);
    if (v > isoOf(on.getFullYear(), on.getMonth() + 1, on.getDate()) || age > 150) { error.set(L().future ?? t`That date is in the future.`); return; }
    error.set(null);
    decide(age >= min(), age, v);
  };

  // three numeric fields in the locale's order; a full field moves on to the next one
  const LEN = { day: 2, month: 2, year: 4 } as const;
  const fields = (): unknown => {
    const order = fieldOrder(loc());
    const name = { day: () => L().day ?? t`Day`, month: () => L().month ?? t`Month`, year: () => L().year ?? t`Year` };
    return h("fieldset", { class: "m-age-fields", "aria-describedby": () => (error() ? ids.error : null) },
      h("legend", { class: "m-sr-only" }, () => L().birthDate ?? t`Date of birth`),
      order.map((k, i) => {
        const id = uid(`m-age-${k}`);
        return h(Field, { id, label: name[k], compact: true, class: `m-age-${k}` },
          h(TextInput, {
            id, inputmode: "numeric", maxlength: LEN[k], autocomplete: `bday-${k}`, placeholder: k === "year" ? t`YYYY` : k === "month" ? t`MM` : t`DD`,
            invalid: live(() => !!error()), value: live(() => parts[k]()),
            ref: (el: HTMLInputElement) => { inputs[k] = el; },
            onChange: (v: string) => {
              const clean = v.replace(/\D+/g, "").slice(0, LEN[k]);
              parts[k].set(clean);
              const next = order[i + 1];
              if (clean.length === LEN[k] && next && inputs[k] === globalThis.document?.activeElement) inputs[next]?.focus();
            },
          }));
      }));
  };
  const today = (): IsoDate => { const on = new Date(nowMs(props.now)); return isoOf(on.getFullYear(), on.getMonth() + 1, on.getDate()); };
  const ask = (): unknown => {
    const confirmMode = mode() === "confirm";
    return h("div", { class: "m-age-ask", role: "group", "aria-labelledby": ids.title, onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && !confirmMode && !e.defaultPrevented && (e.target as Element).tagName === "INPUT") { e.preventDefault(); submit(); } } },
      ownIcon(props.icons?.gate, shieldCheck, "m-age-icon"),
      h("h3", { class: "m-age-title", id: ids.title }, props.title ?? (() => L().title ?? t`Age check`)),
      h("p", { class: "m-age-lead" }, () => (confirmMode ? L().question?.(min()) ?? t`Are you ${min()} or older?` : L().lead?.(min()) ?? t`This content is for people ${min()} and older. Enter your date of birth.`)),
      confirmMode
        ? h("div", { class: "m-age-actions" },
          h(Button, { variant: "primary", onClick: () => decide(true) }, () => L().yes ?? t`Yes, I am`),
          h(Button, { variant: "secondary", onClick: () => decide(false) }, () => L().no ?? t`No`))
        : [
          mode() === "picker"
            ? h(Field, { label: () => L().birthDate ?? t`Date of birth`, class: "m-age-picker" }, h(DatePicker, { value: live(() => picked()), onChange: (v: IsoDate | null) => picked.set(isIso(v) ? v : null), max: today(), locale: loc(), invalid: live(() => !!error()) }))
            : fields(),
          h("p", { class: "m-age-error", id: ids.error, role: "alert" }, () => error() ?? ""),
          h("div", { class: "m-age-actions" }, h(Button, { variant: "primary", onClick: submit }, () => L().submit ?? t`Continue`)),
          props.keepBirthDate ? null : h("p", { class: "m-age-privacy" }, () => L().privacy ?? t`We don't store your date of birth.`),
        ]);
  };
  const blocked = (): unknown => h("div", { class: "m-age-blocked", role: "alert" },
    ownIcon(props.icons?.blocked, ban, "m-age-icon"),
    props.blockedContent ?? [
      h("h3", { class: "m-age-title" }, () => L().blocked ?? t`Sorry, you can't view this`),
      h("p", { class: "m-age-lead" }, () => L().blockedLead?.(min()) ?? t`You must be ${min()} or older to see this content.`)],
    h("div", { class: "m-age-actions" },
      props.onExit ? h(Button, { variant: "primary", onClick: () => props.onExit?.() }, () => L().exit ?? t`Leave`) : null,
      props.retry ? h(Button, { variant: "ghost", onClick: () => { parts.day.set(""); parts.month.set(""); parts.year.set(""); picked.set(null); said.set(""); state.set("ask"); } }, () => L().retry ?? t`I entered it wrong`) : null));

  let body!: HTMLElement;
  const root = h("div", { class: () => cx("m-age", `is-${state()}`, val(props.class)) },
    body = h("div", { class: "m-age-body" }, () => { const s = state(); if (s !== "passed") mode(); return untrack(() => (s === "passed" ? props.children ?? null : h("div", { class: "m-age-card" }, s === "blocked" ? blocked() : ask()))); }) as HTMLElement,
    h(LiveStatus, { visible: false, text: said })) as HTMLElement;

  let first = true;
  effect(() => {
    const s = state();
    untrack(() => {
      if (first) { first = false; return; }
      swapIn(body.firstElementChild, props.motion, s);
      // the first field again after "I entered it wrong"
      if (s === "ask") (body.querySelector("input") as HTMLInputElement | null)?.focus();
    });
  });
  return root;
}
