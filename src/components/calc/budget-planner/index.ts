// BudgetPlanner (march/calc): a month's income and where it goes. Rows of spending (a name, an amount, a colour) are
// edited in place, added and removed; a donut (PieChart) shows each row's share with what is left as its own slice,
// a Progress bar fills with what is spent (warn near the end, danger past it) and the left-over figure glides to its
// new value. UI only: it adds up what people type; no account is read, no money moves, no advice is given.
//
// READ prop income (bind), items (bind), currency, editable, chart, warnAt, labels, motion
// STATE income, items (local when not bound)
// DERIVE spent, left, share per row, slices
// COMPOSE MoneyInput, TextInput, IconButton, Button, PieChart, Progress, StatTile
// ANIMATE slices turn (PieChart), the bar fills (Progress), figures glide (tween), a new row slides in (play)
// FORMAT money, percent
// EMIT onSummary
// TRANSLATE every text
import "./budget-planner.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { MoneyInput } from "../../forms/number-input/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { PieChart } from "../../data/pie-chart/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { StatTile } from "../../data/stat-tile/index.ts";
import { formatMoney, glide } from "../money.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One row of spending. @tr Bir harcama satırı. */
export interface BudgetItem { id: string; label: string; amount: number; color?: string | undefined }
/** What the budget adds up to. @tr Bütçenin toplamı. */
export interface BudgetSummary { income: number; spent: number; left: number; share: number }

/** Own texts. @tr Kendi metinler. */
export interface BudgetPlannerLabels {
  income?: string | undefined;
  spent?: string | undefined;
  left?: string | undefined;
  over?: string | undefined;
  add?: string | undefined;
  newItem?: string | undefined;
  name?: ((n: number) => string) | undefined;
  amount?: ((name: string) => string) | undefined;
  remove?: ((name: string) => string) | undefined;
  chart?: string | undefined;
  share?: ((percent: string) => string) | undefined;
}

export interface BudgetPlannerProps {
  /** Income for the period; `bind:income` (default 30 000). @tr Dönemin geliri; `bind:income` (varsayılan 30 000). */
  income?: MaybeFn<number | undefined>;
  /** Writes the income back (`bind:income`). @tr Geliri geri yazar (`bind:income`). */
  setIncome?: ((v: number) => void) | undefined;
  /** Spending rows; `bind:items`. @tr Harcama satırları; `bind:items`. */
  items?: MaybeFn<readonly BudgetItem[] | undefined>;
  /** Writes the rows back (`bind:items`). @tr Satırları geri yazar (`bind:items`). */
  setItems?: ((v: BudgetItem[]) => void) | undefined;
  /** ISO 4217 currency (default "USD"). @tr ISO 4217 para birimi (varsayılan "USD"). */
  currency?: MaybeFn<string | undefined>;
  /** Edit, add and remove rows (default true); false shows the figures only. @tr Satırları düzenle, ekle, kaldır (varsayılan true); false yalnız rakamları gösterir. */
  editable?: MaybeFn<boolean | undefined>;
  /** The donut of shares (default true). @tr Payların halka grafiği (varsayılan true). */
  chart?: MaybeFn<boolean | undefined>;
  /** Share of income from which the bar warns (default 0.9). @tr Çubuğun uyardığı gelir payı (varsayılan 0.9). */
  warnAt?: MaybeFn<number | undefined>;
  /** Called when the figures change. @tr Rakamlar değişince çağrılır. */
  onSummary?: Handler<[s: BudgetSummary]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: BudgetPlannerLabels | undefined;
  /** false / "none": figures jump, slices and rows appear at once (reduced motion does the same). @tr false / "none": rakamlar atlar, dilimler ve satırlar hemen gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const PALETTE = ["brand-blue", "brand-orange", "brand-green", "brand-purple", "brand-pink", "brand-gold", "cat-2", "cat-5"];

/** `<BudgetPlanner currency="TRY" />`, `<BudgetPlanner bind:income={$income} bind:items={$rows} />` */
export function BudgetPlanner(props: BudgetPlannerProps): Element {
  const L = (): BudgetPlannerLabels => props.labels ?? {};
  const [income, setIncome] = model<number>(props, 30000, "income");
  const [items, setItems] = model<readonly BudgetItem[]>(props, untrack(() => [
    { id: "rent", label: t`Rent`, amount: 12000 }, { id: "food", label: t`Groceries`, amount: 6000 },
    { id: "transport", label: t`Transport`, amount: 2500 }, { id: "bills", label: t`Bills`, amount: 3000 }, { id: "fun", label: t`Going out`, amount: 2000 },
  ]), "items");
  const cur = (): string => val(props.currency) ?? "USD";
  const money = (v: number): string => formatMoney(v, cur(), locale());
  const pct = (v: number): string => new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }).format(v);
  const colorOf = (it: BudgetItem, i: number): string => it.color ?? PALETTE[i % PALETTE.length]!;
  const spent = computed(() => items().reduce((s, x) => s + (Number.isFinite(x.amount) ? Math.max(0, x.amount) : 0), 0));
  const left = computed(() => (income() ?? 0) - spent());
  const share = computed(() => ((income() ?? 0) > 0 ? spent() / (income() ?? 1) : spent() > 0 ? Infinity : 0));
  effect(() => { const s = { income: income() ?? 0, spent: spent(), left: left(), share: share() }; untrack(() => props.onSummary?.(s)); });
  const leftShown = glide(left, props.motion), spentShown = glide(spent, props.motion);
  const tone = (): "primary" | "warn" | "danger" => (share() > 1 ? "danger" : share() >= (val(props.warnAt) ?? 0.9) ? "warn" : "primary");
  const slices = computed(() => {
    const rows = items().map((x, i) => ({ label: x.label || t`Untitled`, value: Math.max(0, x.amount || 0), color: `var(--m-${colorOf(x, i)})` }));
    if (left() > 0) rows.push({ label: L().left ?? t`Left`, value: left(), color: "var(--m-border)" });
    return rows;
  });
  const update = (id: string, patch: Partial<BudgetItem>): void => setItems(untrack(items).map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const row = (it: () => BudgetItem & { i: number }): Element => {
    const name = (): string => it().label || t`Untitled`;
    const el = h("li", { class: "m-budget-row" },
      h("span", { class: "m-budget-dot", "aria-hidden": "true", style: () => ({ "--m-budget-c": `var(--m-${colorOf(it(), it().i)})` }) }),
      h(TextInput, { class: "m-budget-name", value: live(() => it().label), onChange: (v: string) => update(it().id, { label: v }), "aria-label": L().name?.(it().i + 1) ?? t`Name of row ${it().i + 1}` }),
      h(MoneyInput, { class: "m-budget-amount", value: live(() => it().amount), onChange: (v: number | null) => update(it().id, { amount: Math.max(0, v ?? 0) }), get currency() { return cur(); }, min: 0, "aria-label": L().amount?.(name()) ?? t`Amount for ${name()}` }),
      h("span", { class: "m-budget-share", "aria-hidden": "true" }, () => ((income() ?? 0) > 0 ? pct(Math.max(0, it().amount) / (income() ?? 1)) : "")),
      h(IconButton, { class: "m-budget-remove", size: "sm", variant: "ghost" as never, icon: xIcon, label: () => L().remove?.(name()) ?? t`Remove ${name()}`, onClick: () => setItems(untrack(items).filter((x) => x.id !== it().id)) })) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["translateY(-6px)", "none"] }, { duration: 220, easing: "out" }));
    return el;
  };
  const readRow = (it: () => BudgetItem & { i: number }): Element => h("li", { class: "m-budget-row is-read" },
    h("span", { class: "m-budget-dot", "aria-hidden": "true", style: () => ({ "--m-budget-c": `var(--m-${colorOf(it(), it().i)})` }) }),
    h("span", { class: "m-budget-label" }, () => it().label || t`Untitled`),
    h("span", { class: "m-budget-value" }, () => money(it().amount)),
    h("span", { class: "m-budget-share" }, () => ((income() ?? 0) > 0 ? pct(Math.max(0, it().amount) / (income() ?? 1)) : ""))) as Element;

  return h("div", { class: () => cx("m-budget", left() < 0 && "is-over", val(props.class)) },
    h("div", { class: "m-budget-head" },
      h("label", { class: "m-budget-income" }, h("span", { class: "m-budget-caption" }, () => L().income ?? t`Income`),
        val(props.editable) === false ? h("strong", { class: "m-budget-value" }, () => money(income() ?? 0))
          : h(MoneyInput, { value: live(income), onChange: (v: number | null) => setIncome(Math.max(0, v ?? 0)), get currency() { return cur(); }, min: 0 })),
      h(StatTile, { class: "m-budget-spent", variant: "tile", label: () => L().spent ?? t`Spent`, value: () => money(spentShown()) }),
      h(StatTile, { class: "m-budget-left", variant: "tile", label: () => (left() < 0 ? L().over ?? t`Over budget` : L().left ?? t`Left`), value: () => money(Math.abs(leftShown())) })),
    h(Progress, { class: "m-budget-bar", value: () => Math.min(1, share()) * 100, max: 100, get tone() { return tone(); }, ariaLabel: () => L().share?.(pct(share())) ?? t`${pct(Number.isFinite(share()) ? share() : 1)} of income spent`, smooth: true }),
    h("div", { class: "m-budget-body" },
      h("div", { class: "m-budget-list" },
        h("ul", { class: "m-budget-rows" }, h(For, { each: () => items().map((x, i) => ({ ...x, i })), key: "id", children: (x: () => BudgetItem & { i: number }) => (val(props.editable) === false ? readRow(x) : row(x)) })),
        () => (val(props.editable) === false ? null : h(Button, { class: "m-budget-add", size: "sm", icon: plus, onClick: () => setItems([...untrack(items), { id: uid("bud"), label: L().newItem ?? t`New item`, amount: 0 }]) }, () => L().add ?? t`Add a row`))),
      () => (val(props.chart) === false ? null : h(PieChart, { class: "m-budget-chart", data: slices, x: "label", y: "value", donut: 0.62, height: 220, legend: false,
        get colors() { return slices().map((s) => s.color); }, format: (v: number) => money(v), get center() { return h("span", { class: "m-budget-center" }, () => pct(Number.isFinite(share()) ? share() : 1)); },
        title: L().chart ?? t`Where the income goes`, get animate() { return !still(props.motion); } })))) as Element;
}
