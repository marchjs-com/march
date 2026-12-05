// BoardingPass (march/life): a ticket to show at the gate. A coloured band with the carrier and the number; the two big
// codes (IST → NAV) with their cities and times, joined by a dashed arc the plane (or train, or bus) flies along to the
// trip's progress; the facts in a row (date, gate, boarding, seat, zone, cabin); a perforated stub with a QR code
// (QrCode); a status badge (on time, boarding pulses, delayed, gate change, cancelled). "More" flips the card to its
// back with the details and notes; "Add to wallet" is a hook (the pass file is yours to make).
//
// READ prop passenger, carrier, number, from, to, date, gate, seat, boarding, zone, cabin, terminal, code, status,
//      statusText, mode, color, progress, details, notes, side (bind), onWallet, labels, motion
// STATE side (local when not bound)
// COMPOSE QrCode, Badge, Button (wallet), IconButton (flip), KeyValue (back)
// ANIMATE the vehicle flies along the arc (rotate, play), the card flips (play), the status pulses
// FORMAT date, time
// EMIT onWallet
// TRANSLATE every text
import "./boarding-pass.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, setStyle, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { rotateCw } from "../../../icons/glyphs/rotateCw.ts";
import { wallet } from "../../../icons/glyphs/wallet.ts";
import { truck } from "../../../icons/glyphs/truck.ts";
import { QrCode } from "../../data/qr-code/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { KeyValue } from "../../data/key-value/index.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { planeIcon, trainIcon } from "../travel-icons.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One end of the trip. @tr Yolculuğun bir ucu. */
export interface PassStop { code: string; city?: string | undefined; time?: string | undefined }
/** The state of the trip. @tr Yolculuğun durumu. */
export type PassStatus = "on-time" | "boarding" | "delayed" | "gate-change" | "cancelled" | "departed";

/** Own texts. @tr Kendi metinler. */
export interface BoardingPassLabels {
  passenger?: string | undefined;
  date?: string | undefined;
  gate?: string | undefined;
  boarding?: string | undefined;
  seat?: string | undefined;
  zone?: string | undefined;
  cabin?: string | undefined;
  terminal?: string | undefined;
  more?: string | undefined;
  front?: string | undefined;
  wallet?: string | undefined;
  code?: ((number: string) => string) | undefined;
  status?: Partial<Record<PassStatus, string>> | undefined;
  route?: ((from: string, to: string) => string) | undefined;
}

export interface BoardingPassProps {
  /** The traveller's name. @tr Yolcunun adı. */
  passenger: MaybeFn<string>;
  /** The carrier's name. @tr Taşıyıcının adı. */
  carrier?: MaybeFn<string | undefined>;
  /** Flight, train or bus number ("TK 2012"). @tr Uçuş, tren ya da otobüs numarası ("TK 2012"). */
  number?: MaybeFn<string | undefined>;
  /** Where it leaves from. @tr Kalkış yeri. */
  from: MaybeFn<PassStop>;
  /** Where it arrives. @tr Varış yeri. */
  to: MaybeFn<PassStop>;
  /** The day (ISO date or a Date). @tr Gün (ISO tarih ya da Date). */
  date?: MaybeFn<string | Date | undefined>;
  /** Gate or platform. @tr Kapı ya da peron. */
  gate?: MaybeFn<string | undefined>;
  /** Seat. @tr Koltuk. */
  seat?: MaybeFn<string | undefined>;
  /** Boarding time ("09:10"). @tr Biniş saati ("09:10"). */
  boarding?: MaybeFn<string | undefined>;
  /** Boarding zone or group. @tr Biniş bölgesi ya da grubu. */
  zone?: MaybeFn<string | undefined>;
  /** Cabin or class. @tr Kabin ya da sınıf. */
  cabin?: MaybeFn<string | undefined>;
  /** Terminal. @tr Terminal. */
  terminal?: MaybeFn<string | undefined>;
  /** The text of the QR code (default from the number, date and seat). @tr QR kodunun metni (varsayılan numara, tarih ve koltuktan). */
  code?: MaybeFn<string | undefined>;
  /** "on-time" (default), "boarding", "delayed", "gate-change", "cancelled", "departed". @tr "on-time" (varsayılan), "boarding", "delayed", "gate-change", "cancelled", "departed". */
  status?: MaybeFn<PassStatus | undefined>;
  /** Own status text ("Delayed 25 min"). @tr Kendi durum metni ("25 dk rötar"). */
  statusText?: MaybeFn<string | undefined>;
  /** "flight" (default), "train" or "bus". @tr "flight" (varsayılan), "train" ya da "bus". */
  mode?: MaybeFn<"flight" | "train" | "bus" | undefined>;
  /** Band colour, a theme token (default the accent). @tr Bant rengi, bir tema jetonu (varsayılan vurgu rengi). */
  color?: MaybeFn<string | undefined>;
  /** Where the vehicle is on the arc, 0–1 (default 0.5; live tracking moves it). @tr Aracın yay üstündeki yeri, 0–1 (varsayılan 0.5; canlı izleme taşır). */
  progress?: MaybeFn<number | undefined>;
  /** More rows on the back. @tr Arka yüzde ek satırlar. */
  details?: MaybeFn<readonly { label: string; value: unknown }[] | undefined>;
  /** A note on the back. @tr Arka yüzde bir not. */
  notes?: MaybeFn<string | undefined>;
  /** "front" (default) or "back"; `bind:side`. @tr "front" (varsayılan) ya da "back"; `bind:side`. */
  side?: MaybeFn<"front" | "back" | undefined>;
  /** Writes the side back (`bind:side`). @tr Yüzü geri yazar (`bind:side`). */
  setSide?: ((v: "front" | "back") => void) | undefined;
  /** "Add to wallet" (a hook; without it there is no button). @tr "Cüzdana ekle" (bir kanca; verilmezse düğme olmaz). */
  onWallet?: Handler<[]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: BoardingPassLabels | undefined;
  /** false / "none": no flight along the arc, no flip, no pulse (reduced motion does the same). @tr false / "none": yayda uçuş yok, çevirme yok, nabız yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const SWEEP = 120; // degrees of the arc the vehicle travels

/** `<BoardingPass passenger="Ayşe Yılmaz" carrier="HADİ Air" number="HD 204" from={{ code: "IST", city: "İstanbul", time: "09:40" }} to={{ code: "NAV", city: "Nevşehir", time: "11:05" }} seat="12A" />` */
export function BoardingPass(props: BoardingPassProps): Element {
  const L = (): BoardingPassLabels => props.labels ?? {};
  const [side, setSide] = model<"front" | "back">(props, "front", "side");
  const from = (): PassStop => val(props.from), to = (): PassStop => val(props.to);
  const status = (): PassStatus => val(props.status) ?? "on-time";
  const dateText = computed(() => { const d = val(props.date); if (!d) return ""; const v = d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T12:00:00`); return Number.isNaN(v.getTime()) ? String(d) : new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(v); });
  const statusWord = (): string => val(props.statusText) ?? L().status?.[status()] ?? ({ "on-time": t`On time`, boarding: t`Boarding`, delayed: t`Delayed`, "gate-change": t`Gate changed`, cancelled: t`Cancelled`, departed: t`Departed` } as Record<PassStatus, string>)[status()];
  const tone = (): string => ({ "on-time": "success", boarding: "info", delayed: "warn", "gate-change": "warn", cancelled: "danger", departed: "neutral" } as Record<PassStatus, string>)[status()];
  const qrText = (): string => val(props.code) ?? [val(props.number), from().code, to().code, val(props.date) ? String(val(props.date)).slice(0, 10) : "", val(props.seat), val(props.passenger)].filter(Boolean).join("|");
  const icon = (): ReturnType<typeof svgIcon> => { const m = val(props.mode) ?? "flight"; return svgIcon(m === "train" ? trainIcon : m === "bus" ? truck : planeIcon, "m-svg"); };
  const titleId = uid("m-bpass");

  // the vehicle on the arc: a rotation around the arc's centre (compositor only)
  const orbit = h("span", { class: "m-bpass-orbit", "aria-hidden": "true" }, h("span", { class: "m-bpass-vehicle" }, icon)) as HTMLElement;
  const angle = (p: number): number => -SWEEP / 2 + clamp(p, 0, 1) * SWEEP;
  let lastAngle = angle(0);
  effect(() => {
    const a = angle(val(props.progress) ?? 0.5);
    untrack(() => {
      setStyle(orbit, { transform: `rotate(${a}deg)` });
      if (!still(props.motion)) { const from0 = lastAngle; queueMicrotask(() => play(orbit, { transform: [`rotate(${from0}deg)`, `rotate(${a}deg)`] }, { duration: 1400, easing: "inOut" })); }
      lastAngle = a;
    });
  });

  const fact = (label: () => string, v: MaybeFn<string | undefined>, cls = ""): unknown => () => (val(v) ? h("div", { class: cx("m-bpass-fact", cls) }, h("span", { class: "m-bpass-k" }, label), h("span", { class: "m-bpass-v" }, () => val(v))) : null);
  const front = h("div", { class: "m-bpass-face is-front", "aria-hidden": () => String(side() === "back") },
    h("header", { class: "m-bpass-band" },
      h("span", { class: "m-bpass-carrier" }, () => val(props.carrier) ?? ""),
      h("span", { class: "m-bpass-number" }, () => val(props.number) ?? ""),
      h(Badge, { class: "m-bpass-status", get tone() { return tone() as never; }, dot: true, get pulse() { return status() === "boarding" && !still(props.motion); }, size: "xs" }, statusWord)),
    h("div", { class: "m-bpass-route", role: "img", "aria-label": () => L().route?.(from().city ?? from().code, to().city ?? to().code) ?? t`From ${from().city ?? from().code} to ${to().city ?? to().code}` },
      h("div", { class: "m-bpass-end" }, h("span", { class: "m-bpass-code" }, () => from().code), h("span", { class: "m-bpass-city" }, () => from().city ?? ""), h("span", { class: "m-bpass-time" }, () => from().time ?? "")),
      h("div", { class: "m-bpass-arc" }, orbit),
      h("div", { class: "m-bpass-end is-to" }, h("span", { class: "m-bpass-code" }, () => to().code), h("span", { class: "m-bpass-city" }, () => to().city ?? ""), h("span", { class: "m-bpass-time" }, () => to().time ?? ""))),
    h("div", { class: "m-bpass-facts" },
      fact(() => L().passenger ?? t`Passenger`, () => val(props.passenger), "is-wide"),
      fact(() => L().date ?? t`Date`, () => dateText()),
      fact(() => L().gate ?? t`Gate`, props.gate),
      fact(() => L().boarding ?? t`Boarding`, props.boarding),
      fact(() => L().seat ?? t`Seat`, props.seat, "is-big"),
      fact(() => L().zone ?? t`Zone`, props.zone),
      fact(() => L().cabin ?? t`Class`, props.cabin)),
    h("div", { class: "m-bpass-stub" },
      h(QrCode, { class: "m-bpass-qr", get value() { return qrText(); }, size: 112, margin: 1, label: () => L().code?.(val(props.number) ?? "") ?? t`Boarding code ${val(props.number) ?? ""}`, get motion() { return val(props.motion); } }),
      h("div", { class: "m-bpass-actions" },
        props.onWallet ? h(Button, { size: "sm", icon: wallet, onClick: () => props.onWallet?.() }, () => L().wallet ?? t`Add to wallet`) : null,
        h(IconButton, { size: "sm", icon: rotateCw, label: () => L().more ?? t`Show the back`, onClick: () => flip("back") }))));
  const back = h("div", { class: "m-bpass-face is-back", "aria-hidden": () => String(side() === "front") },
    h("h3", { class: "m-bpass-back-title" }, () => `${val(props.number) ?? ""} · ${from().code} → ${to().code}`),
    h(KeyValue, { class: "m-bpass-details", columns: 2, get items() { return [
      { label: L().passenger ?? t`Passenger`, value: val(props.passenger) },
      { label: L().terminal ?? t`Terminal`, value: val(props.terminal) ?? null, hidden: !val(props.terminal) },
      { label: L().gate ?? t`Gate`, value: val(props.gate) ?? null },
      { label: L().seat ?? t`Seat`, value: val(props.seat) ?? null },
      ...(val(props.details) ?? []),
    ]; } }),
    () => (val(props.notes) ? h("p", { class: "m-bpass-notes" }, () => val(props.notes)) : null),
    h(IconButton, { class: "m-bpass-flipback", size: "sm", icon: rotateCw, label: () => L().front ?? t`Show the front`, onClick: () => flip("front") }));
  const card = h("div", { class: () => cx("m-bpass-card", side() === "back" && "is-flipped") }, front, back) as HTMLElement;
  const flip = (to: "front" | "back"): void => {
    if (!still(props.motion)) play(card, { transform: [`rotateY(${to === "back" ? 0 : 180}deg)`, `rotateY(${to === "back" ? 180 : 0}deg)`] }, { duration: 520, easing: "inOut" });
    setSide(to);
  };

  return h("article", { class: () => cx("m-bpass", `is-${status()}`, val(props.class)), "aria-labelledby": titleId, style: () => (val(props.color) ? { "--m-bpass-c": `var(--m-${val(props.color)})` } : {}) },
    h("span", { class: "m-sr-only", id: titleId }, () => `${val(props.carrier) ?? ""} ${val(props.number) ?? ""} ${from().code} → ${to().code}, ${statusWord()}`),
    card) as Element;
}
