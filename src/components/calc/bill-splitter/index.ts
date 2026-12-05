// BillSplitter (march/calc): who owes what of a shared bill. The bill (MoneyInput), a tip chosen with Segmented (none,
// 10, 15, 20 % or your own steps), the people (an Avatar and a name each, added and removed) and, in "shares" mode, a
// weight per person (two adults and a child: 2, 2, 1). Every person's part glides to its new value; the parts always add
// up to the total to the cent (the leftover cents go to the largest remainders); "round up" rounds each part up to a
// whole unit and shows the extra. UI only: it divides a number; nothing is charged, no money moves.
//
// READ prop total (bind), tip (bind), tips, people (bind), mode (bind), roundUp (bind), currency, editable, labels, motion
// STATE total, tip, people, mode, roundUp (local when not bound)
// DERIVE the tip, the grand total, every part (splitAmount)
// COMPOSE MoneyInput, Segmented, Avatar, TextInput, NumberInput, IconButton, Button, Toggle
// ANIMATE parts glide (tween), a new person pops in (play)
// FORMAT money
// EMIT onSplit
// TRANSLATE every text
import "./bill-splitter.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { tween } from "../../../motion/values.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { MoneyInput, NumberInput } from "../../forms/number-input/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { formatMoney, currencyDigits, glide } from "../money.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One person at the table. @tr Masadaki bir kişi. */
export interface SplitPerson { id: string; name: string; shares?: number | undefined }
/** The split, as onSplit reports it. @tr onSplit'in bildirdiği paylaşım. */
export interface BillSplit { subtotal: number; tip: number; total: number; parts: { id: string; amount: number }[]; extra: number }

/** Divide `total` by `weights` in whole minor units (cents): the parts always add up; leftover cents go to the largest remainders. @tr `total` tutarını `weights` ağırlıklarıyla tam küsurat birimleriyle (kuruş) böler: parçalar her zaman toplamı verir; artan kuruşlar en büyük kalanlara gider. */
export function splitAmount(total: number, weights: readonly number[], decimals = 2): number[] {
  const unit = 10 ** decimals, cents = Math.round(Math.max(0, total) * unit);
  const w = weights.map((x) => (Number.isFinite(x) && x > 0 ? x : 0)), sum = w.reduce((a, b) => a + b, 0);
  if (!w.length || sum === 0) return w.map(() => 0);
  const raw = w.map((x) => (cents * x) / sum), base = raw.map(Math.floor);
  let left = cents - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; left > 0 && k < order.length; k++, left--) base[order[k]!.i]! += 1;
  return base.map((c) => c / unit);
}

/** Own texts. @tr Kendi metinler. */
export interface BillSplitterLabels {
  bill?: string | undefined;
  tip?: string | undefined;
  noTip?: string | undefined;
  mode?: string | undefined;
  equal?: string | undefined;
  shares?: string | undefined;
  roundUp?: string | undefined;
  people?: string | undefined;
  add?: string | undefined;
  person?: ((n: number) => string) | undefined;
  name?: ((n: number) => string) | undefined;
  weight?: ((name: string) => string) | undefined;
  remove?: ((name: string) => string) | undefined;
  total?: ((amount: string) => string) | undefined;
  tipAmount?: ((amount: string) => string) | undefined;
  extra?: ((amount: string) => string) | undefined;
  owes?: ((name: string, amount: string) => string) | undefined;
}

export interface BillSplitterProps {
  /** The bill before the tip; `bind:total` (default 0). @tr Bahşişten önceki hesap; `bind:total` (varsayılan 0). */
  total?: MaybeFn<number | undefined>;
  /** Writes the bill back (`bind:total`). @tr Hesabı geri yazar (`bind:total`). */
  setTotal?: ((v: number) => void) | undefined;
  /** Tip in percent; `bind:tip` (default 0). @tr Yüzde olarak bahşiş; `bind:tip` (varsayılan 0). */
  tip?: MaybeFn<number | undefined>;
  /** Writes the tip back (`bind:tip`). @tr Bahşişi geri yazar (`bind:tip`). */
  setTip?: ((v: number) => void) | undefined;
  /** The tip steps (default 0, 10, 15, 20); an empty list hides the tip. @tr Bahşiş adımları (varsayılan 0, 10, 15, 20); boş liste bahşişi gizler. */
  tips?: MaybeFn<readonly number[] | undefined>;
  /** The people; `bind:people` (default two). @tr Kişiler; `bind:people` (varsayılan iki kişi). */
  people?: MaybeFn<readonly SplitPerson[] | undefined>;
  /** Writes the people back (`bind:people`). @tr Kişileri geri yazar (`bind:people`). */
  setPeople?: ((v: SplitPerson[]) => void) | undefined;
  /** "equal" (default) or "shares" (a weight per person); `bind:mode`. @tr "equal" (varsayılan) ya da "shares" (kişi başı ağırlık); `bind:mode`. */
  mode?: MaybeFn<"equal" | "shares" | undefined>;
  /** Writes the mode back (`bind:mode`). @tr Kipi geri yazar (`bind:mode`). */
  setMode?: ((v: "equal" | "shares") => void) | undefined;
  /** Round every part up to a whole unit; `bind:roundUp`. @tr Her parçayı tam birime yukarı yuvarla; `bind:roundUp`. */
  roundUp?: MaybeFn<boolean | undefined>;
  /** Writes round up back (`bind:roundUp`). @tr Yukarı yuvarlamayı geri yazar (`bind:roundUp`). */
  setRoundUp?: ((v: boolean) => void) | undefined;
  /** ISO 4217 currency (default "USD"). @tr ISO 4217 para birimi (varsayılan "USD"). */
  currency?: MaybeFn<string | undefined>;
  /** Names, weights, add and remove (default true). @tr Adlar, ağırlıklar, ekle ve kaldır (varsayılan true). */
  editable?: MaybeFn<boolean | undefined>;
  /** Called when the split changes. @tr Paylaşım değişince çağrılır. */
  onSplit?: Handler<[s: BillSplit]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: BillSplitterLabels | undefined;
  /** false / "none": parts jump, people appear at once (reduced motion does the same). @tr false / "none": parçalar atlar, kişiler hemen gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<BillSplitter currency="TRY" total={840} />`, `<BillSplitter bind:people={$friends} mode="shares" tip={10} />` */
export function BillSplitter(props: BillSplitterProps): Element {
  const L = (): BillSplitterLabels => props.labels ?? {};
  const [total, setTotal] = model<number>(props, 0, "total");
  const [tip, setTip] = model<number>(props, 0, "tip");
  const [people, setPeople] = model<readonly SplitPerson[]>(props, untrack(() => [{ id: "p1", name: t`Person ${1}` }, { id: "p2", name: t`Person ${2}` }]), "people");
  const [mode, setMode] = model<"equal" | "shares">(props, "equal", "mode");
  const [roundUp, setRoundUp] = model<boolean>(props, false, "roundUp");
  const cur = (): string => val(props.currency) ?? "USD";
  const money = (v: number): string => formatMoney(v, cur(), locale());
  const tipAmount = computed(() => Math.round((total() ?? 0) * (tip() ?? 0)) / 100);
  const grand = computed(() => (total() ?? 0) + tipAmount());
  const split = computed((): BillSplit => {
    const list = people(), d = currencyDigits(cur());
    const weights = list.map((p) => (mode() === "shares" ? p.shares ?? 1 : 1));
    let parts = splitAmount(grand(), weights, d);
    let extra = 0;
    if (roundUp()) { const up = parts.map((x) => Math.ceil(x)); extra = up.reduce((a, b) => a + b, 0) - grand(); parts = up; }
    return { subtotal: total() ?? 0, tip: tipAmount(), total: grand(), parts: list.map((p, i) => ({ id: p.id, amount: parts[i] ?? 0 })), extra: Math.max(0, Math.round(extra * 100) / 100) };
  });
  effect(() => { const s = split(); untrack(() => props.onSplit?.(s)); });
  const grandShown = glide(grand, props.motion);
  const tipSteps = (): readonly number[] => val(props.tips) ?? [0, 10, 15, 20];
  const update = (id: string, patch: Partial<SplitPerson>): void => setPeople(untrack(people).map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const person = (p: () => SplitPerson & { i: number }): Element => {
    const amount = (): number => split().parts.find((x) => x.id === p().id)?.amount ?? 0;
    const tw = tween(amount, { duration: 380 });
    const shown = (): number => (still(props.motion) ? amount() : tw());
    const name = (): string => p().name || (L().person?.(p().i + 1) ?? t`Person ${p().i + 1}`);
    const edit = val(props.editable) !== false;
    const el = h("li", { class: "m-split-person" },
      h(Avatar, { class: "m-split-avatar", size: "md", name, decorative: true }),
      edit ? h(TextInput, { class: "m-split-name", value: live(() => p().name), onChange: (v: string) => update(p().id, { name: v }), "aria-label": L().name?.(p().i + 1) ?? t`Name of person ${p().i + 1}` })
        : h("span", { class: "m-split-name" }, name),
      () => (mode() === "shares" ? (edit ? h(NumberInput, { class: "m-split-shares", value: live(() => p().shares ?? 1), onChange: (v: number | null) => update(p().id, { shares: Math.max(0, v ?? 0) }), min: 0, decimals: 2, "aria-label": L().weight?.(name()) ?? t`Shares of ${name()}` })
        : h("span", { class: "m-split-shares" }, () => `× ${p().shares ?? 1}`)) : null),
      h("output", { class: "m-split-amount", "aria-label": () => L().owes?.(name(), money(amount())) ?? t`${name()} pays ${money(amount())}` }, () => money(shown())),
      edit ? h(IconButton, { class: "m-split-remove", size: "sm", variant: "ghost" as never, icon: xIcon, disabled: () => people().length <= 1, label: () => L().remove?.(name()) ?? t`Remove ${name()}`,
        onClick: () => setPeople(untrack(people).filter((x) => x.id !== p().id)) }) : null) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["scale(.96)", "none"] }, { duration: 220, easing: "out" }));
    return el;
  };

  return h("div", { class: () => cx("m-split", val(props.class)) },
    h("div", { class: "m-split-head" },
      h("label", { class: "m-split-field" }, h("span", { class: "m-split-caption" }, () => L().bill ?? t`Bill`),
        h(MoneyInput, { class: "m-split-bill", value: live(total), onChange: (v: number | null) => setTotal(Math.max(0, v ?? 0)), get currency() { return cur(); }, min: 0 })),
      () => (tipSteps().length ? h("div", { class: "m-split-field" }, h("span", { class: "m-split-caption", "aria-hidden": "true" }, () => L().tip ?? t`Tip`),
        h(Segmented, { class: "m-split-tip", "aria-label": L().tip ?? t`Tip`, value: live(tip), onChange: (v: number | null) => setTip(v ?? 0),
          get options() { return tipSteps().map((n) => ({ value: n, label: n === 0 ? L().noTip ?? t`None` : `${n}%` })); } })) : null)),
    h("div", { class: "m-split-mode" },
      h(Segmented, { size: "sm" as const, "aria-label": L().mode ?? t`How to split`, value: live(mode), onChange: (v: "equal" | "shares" | null) => { if (v) setMode(v); },
        get options() { return [{ value: "equal", label: L().equal ?? t`Equally` }, { value: "shares", label: L().shares ?? t`By shares` }]; } }),
      h(Toggle, { class: "m-split-round", value: live(roundUp), setValue: (v: boolean | null) => setRoundUp(!!v), label: () => L().roundUp ?? t`Round up` })),
    h("ul", { class: "m-split-people", "aria-label": L().people ?? t`People` }, h(For, { each: () => people().map((p, i) => ({ ...p, i })), key: "id", children: person })),
    () => (val(props.editable) === false ? null : h(Button, { class: "m-split-add", size: "sm", icon: plus,
      onClick: () => { const n = untrack(people).length + 1; setPeople([...untrack(people), { id: uid("split"), name: L().person?.(n) ?? t`Person ${n}`, shares: 1 }]); } }, () => L().add ?? t`Add a person`)),
    h("div", { class: "m-split-foot", "aria-live": "polite" },
      h("span", { class: "m-split-total" }, () => L().total?.(money(grandShown())) ?? t`Total ${money(grandShown())}`),
      h("span", { class: "m-split-tipline", hidden: () => !tipAmount() }, () => L().tipAmount?.(money(tipAmount())) ?? t`incl. tip ${money(tipAmount())}`),
      h("span", { class: "m-split-extra", hidden: () => !split().extra }, () => L().extra?.(money(split().extra)) ?? t`+${money(split().extra)} from rounding`))) as Element;
}
