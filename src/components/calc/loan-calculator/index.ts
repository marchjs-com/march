// LoanCalculator (march/calc): what a loan costs over its term, as a planning sketch (UI only: nothing is applied for,
// no money moves, no advice is given). The amount (MoneyInput), the yearly rate (PercentInput), the term (a Slider in
// months with the years beside it) and the repayment method (equal payments or equal principal, Segmented) give the
// monthly payment, the total repaid and the total interest (StatTiles whose figures glide to new values), and a stacked
// BarChart of principal and interest per year. A note says it is an estimate; the figures of the lender decide.
//
// READ prop amount (bind), rate (bind), months (bind), method (bind), currency, min/max, chart, note, labels, motion
// STATE amount, rate, months, method (local when not bound)
// DERIVE the schedule (amortize), totals, the yearly rows
// COMPOSE MoneyInput, PercentInput, Slider, Segmented, StatTile, BarChart
// ANIMATE the figures glide (tween), the bars grow (BarChart)
// FORMAT money (Intl currency), count (years)
// EMIT onSummary (the totals)
// TRANSLATE every text
import "./loan-calculator.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { MoneyInput, PercentInput } from "../../forms/number-input/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { StatTile } from "../../data/stat-tile/index.ts";
import { BarChart } from "../../data/bar-chart/index.ts";
import { formatMoney, glide } from "../money.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** "annuity": equal monthly payments; "linear": equal principal, falling payments. @tr "annuity": eşit aylık ödemeler; "linear": eşit anapara, azalan ödemeler. */
export type LoanMethod = "annuity" | "linear";
/** One month of the schedule. @tr Ödeme planının bir ayı. */
export interface LoanMonth { month: number; payment: number; principal: number; interest: number; balance: number }
/** What a loan costs. @tr Bir kredinin maliyeti. */
export interface LoanSummary { payment: number; lastPayment: number; total: number; interest: number; months: LoanMonth[] }

/** The month-by-month schedule of a loan (monthly compounding of a yearly percentage rate). @tr Bir kredinin aylık ödeme planı (yıllık yüzde oranın aylık bileşik hesabı). */
export function amortize(amount: number, yearlyRate: number, months: number, method: LoanMethod = "annuity"): LoanSummary {
  const n = Math.max(1, Math.round(months)), r = Math.max(0, yearlyRate) / 100 / 12, P = Math.max(0, amount);
  const fixed = r === 0 ? P / n : (P * r) / (1 - (1 + r) ** -n);
  const out: LoanMonth[] = [];
  let balance = P;
  for (let m = 1; m <= n; m++) {
    const interest = balance * r;
    let principal = method === "linear" ? P / n : fixed - interest;
    if (m === n) principal = balance;
    balance = Math.max(0, balance - principal);
    out.push({ month: m, payment: principal + interest, principal, interest, balance });
  }
  const total = out.reduce((s, x) => s + x.payment, 0);
  return { payment: out[0]?.payment ?? 0, lastPayment: out[n - 1]?.payment ?? 0, total, interest: total - P, months: out };
}

/** Own texts. @tr Kendi metinler. */
export interface LoanCalculatorLabels {
  amount?: string | undefined;
  rate?: string | undefined;
  term?: string | undefined;
  method?: string | undefined;
  annuity?: string | undefined;
  linear?: string | undefined;
  payment?: string | undefined;
  firstPayment?: string | undefined;
  total?: string | undefined;
  interest?: string | undefined;
  principal?: string | undefined;
  interestPart?: string | undefined;
  chart?: string | undefined;
  year?: ((n: number) => string) | undefined;
  months?: ((n: number) => string) | undefined;
  lastPayment?: ((amount: string) => string) | undefined;
  note?: string | undefined;
}

export interface LoanCalculatorProps {
  /** The amount borrowed; `bind:amount` (default 200 000). @tr Borç alınan tutar; `bind:amount` (varsayılan 200 000). */
  amount?: MaybeFn<number | undefined>;
  /** Writes the amount back (`bind:amount`). @tr Tutarı geri yazar (`bind:amount`). */
  setAmount?: ((v: number) => void) | undefined;
  /** Yearly rate in percent; `bind:rate` (default 3.5). @tr Yüzde olarak yıllık oran; `bind:rate` (varsayılan 3.5). */
  rate?: MaybeFn<number | undefined>;
  /** Writes the rate back (`bind:rate`). @tr Oranı geri yazar (`bind:rate`). */
  setRate?: ((v: number) => void) | undefined;
  /** Term in months; `bind:months` (default 120). @tr Ay olarak vade; `bind:months` (varsayılan 120). */
  months?: MaybeFn<number | undefined>;
  /** Writes the term back (`bind:months`). @tr Vadeyi geri yazar (`bind:months`). */
  setMonths?: ((v: number) => void) | undefined;
  /** "annuity" (default: equal payments) or "linear" (equal principal); `bind:method`. @tr "annuity" (varsayılan: eşit ödemeler) ya da "linear" (eşit anapara); `bind:method`. */
  method?: MaybeFn<LoanMethod | undefined>;
  /** Writes the method back (`bind:method`). @tr Yöntemi geri yazar (`bind:method`). */
  setMethod?: ((v: LoanMethod) => void) | undefined;
  /** The method switch (default true). @tr Yöntem anahtarı (varsayılan true). */
  methods?: MaybeFn<boolean | undefined>;
  /** ISO 4217 currency (default "USD"). @tr ISO 4217 para birimi (varsayılan "USD"). */
  currency?: MaybeFn<string | undefined>;
  /** The term slider's ends in months (default 6 and 360). @tr Vade kaydırıcısının uçları, ay (varsayılan 6 ve 360). */
  minMonths?: number | undefined;
  /** Longest term in months. @tr Ay olarak en uzun vade. */
  maxMonths?: number | undefined;
  /** The yearly bar chart of principal and interest (default true). @tr Anapara ve faizin yıllık çubuk grafiği (varsayılan true). */
  chart?: MaybeFn<boolean | undefined>;
  /** The estimate note under the figures: own text, or false (default a short note). @tr Rakamların altındaki tahmin notu: kendi metin ya da false (varsayılan kısa bir not). */
  note?: MaybeFn<string | false | undefined>;
  /** Called when the figures change. @tr Rakamlar değişince çağrılır. */
  onSummary?: Handler<[s: LoanSummary]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: LoanCalculatorLabels | undefined;
  /** false / "none": figures jump, bars do not grow (reduced motion does the same). @tr false / "none": rakamlar atlar, çubuklar büyümez (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<LoanCalculator currency="TRY" />`, `<LoanCalculator bind:amount={$a} bind:rate={$r} bind:months={$m} method="linear" />` */
export function LoanCalculator(props: LoanCalculatorProps): Element {
  const L = (): LoanCalculatorLabels => props.labels ?? {};
  const [amount, setAmount] = model<number>(props, 200000, "amount");
  const [rate, setRate] = model<number>(props, 3.5, "rate");
  const [months, setMonths] = model<number>(props, 120, "months");
  const [method, setMethod] = model<LoanMethod>(props, "annuity", "method");
  const cur = (): string => val(props.currency) ?? "USD";
  const money = (v: number): string => formatMoney(v, cur(), locale());
  const sum = computed(() => amortize(amount() ?? 0, rate() ?? 0, months() ?? 1, method()));
  effect(() => { const s = sum(); untrack(() => props.onSummary?.(s)); });
  const pay = glide(() => sum().payment, props.motion), total = glide(() => sum().total, props.motion), interest = glide(() => sum().interest, props.motion);
  const years = computed(() => {
    const rows: { year: string; principal: number; interest: number }[] = [];
    for (const m of sum().months) {
      const y = Math.ceil(m.month / 12) - 1;
      const row = (rows[y] ??= { year: L().year?.(y + 1) ?? t`Year ${y + 1}`, principal: 0, interest: 0 });
      row.principal += m.principal; row.interest += m.interest;
    }
    return rows.map((r) => ({ ...r, principal: Math.round(r.principal), interest: Math.round(r.interest) }));
  });
  const termText = (n: number): string => {
    const y = Math.floor(n / 12), m = n % 12;
    return L().months?.(n) ?? (y && m ? t`${y} y ${m} mo` : y ? t`${y} years` : t`${m} months`);
  };
  const note = (): string => { const n = val(props.note); return n === false ? "" : n ?? L().note ?? t`An estimate for planning. The lender's own figures and fees decide.`; };

  return h("div", { class: () => cx("m-loan", val(props.class)) },
    h("div", { class: "m-loan-inputs" },
      h("label", { class: "m-loan-field" }, h("span", { class: "m-loan-label" }, () => L().amount ?? t`Loan amount`),
        h(MoneyInput, { class: "m-loan-amount", value: live(amount), onChange: (v: number | null) => setAmount(Math.max(0, v ?? 0)), get currency() { return cur(); }, min: 0 })),
      h("label", { class: "m-loan-field" }, h("span", { class: "m-loan-label" }, () => L().rate ?? t`Yearly rate`),
        h(PercentInput, { class: "m-loan-rate", value: live(rate), onChange: (v: number | null) => setRate(Math.max(0, v ?? 0)), fraction: false, decimals: 2, min: 0 })),
      h("div", { class: "m-loan-field is-wide" },
        h(Slider, { class: "m-loan-term", label: () => L().term ?? t`Term`, min: props.minMonths ?? 6, max: props.maxMonths ?? 360, step: 6, value: live(months), onChange: (v: number) => setMonths(v), format: termText, valueText: termText })),
      () => (val(props.methods) === false ? null : h("div", { class: "m-loan-field is-wide" },
        h(Segmented, { class: "m-loan-method", "aria-label": L().method ?? t`Repayment`, value: live(method), onChange: (v: LoanMethod | null) => { if (v) setMethod(v); },
          get options() { return [{ value: "annuity", label: L().annuity ?? t`Equal payments` }, { value: "linear", label: L().linear ?? t`Equal principal` }]; } })))),
    h("div", { class: "m-loan-figures", "aria-live": "polite" },
      h(StatTile, { class: "m-loan-pay", variant: "card", size: "lg", label: () => (method() === "linear" ? L().firstPayment ?? t`First monthly payment` : L().payment ?? t`Monthly payment`), value: () => money(pay()),
        hint: () => (method() === "linear" ? L().lastPayment?.(money(sum().lastPayment)) ?? t`Last: ${money(sum().lastPayment)}` : "") }),
      h(StatTile, { variant: "tile", label: () => L().total ?? t`Total repaid`, value: () => money(total()) }),
      h(StatTile, { class: "m-loan-interest", variant: "tile", label: () => L().interest ?? t`Total interest`, value: () => money(interest()) })),
    () => (val(props.chart) === false ? null : h(BarChart, { class: "m-loan-chart", data: years, x: "year", stacked: true, height: 220, legend: "bottom" as const,
      y: ["principal", "interest"], series: [L().principal ?? t`Principal`, L().interestPart ?? t`Interest`], colors: ["var(--m-brand-blue)", "var(--m-brand-orange)"],
      format: (v: number) => money(v), title: L().chart ?? t`Principal and interest per year`, get animate() { return !still(props.motion); } })),
    h("p", { class: "m-loan-note", hidden: () => !note() }, note)) as Element;
}
