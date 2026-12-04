// ActionApproval (march/app): the "the assistant wants to do X" card. What will be done (title, tool, icon), how
// risky it is (low / medium / high), why, what will change (a list, a line diff, the parameters as JSON), parameters
// the person may edit first, and three explicit buttons: Deny, Always allow for this session, Approve. An optional
// countdown denies by itself (held while the pointer or the focus is on the card). Once decided the card folds into
// a one-line receipt with an Undo hook. Nothing is decided by a key press alone: Enter on a focused button only.
//
// It takes an agent's approval request as it is (`request={{ id, tool, title, input, danger, reason, signal }}`):
// danger → high risk, the signal aborting closes it as denied, and `approvalCard(req)` gives the view plus a Promise of
// the decision (`{ ok, note }` and more), which is what an agent's `approve(req)` hook returns. No model, no network.
import "./action-approval.css";
import { h } from "../../../dom/h.ts";
import { signal, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, on, later, uid, rest, icon, type ClassProp, type MaybeFn, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { IconProp } from "../../../icons/types.ts";
import { zap } from "../../../icons/glyphs/zap.ts";
import { shield } from "../../../icons/glyphs/shield.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { Card } from "../../data/card/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { IconTile } from "../../data/icon-tile/index.ts";
import { JsonView } from "../../data/json-view/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** How risky the action is: the tone of the card and of its Approve button. */
export type ApprovalRisk = "low" | "medium" | "high";
/** An agent's approval request, taken as it is (the fields of march/ai's ApprovalRequest; all optional here). */
export interface ApprovalRequestLike {
  id?: string | undefined;
  tool?: string | undefined;
  title?: string | undefined;
  input?: unknown;
  danger?: boolean | undefined;
  reason?: string | undefined;
  signal?: AbortSignal | undefined;
}
/** How a decision came about. */
export type ApprovalBy = "approve" | "deny" | "always" | "timeout" | "abort";
/**
 * The decision: `{ ok, note }` is what an agent's approval hook expects; `input` is the (edited) parameters, `always`
 * asks the app to allow this tool for the rest of the session, `by` says how it was decided and `at` when (ms).
 */
export interface ApprovalDecision { ok: boolean; note?: string | undefined; input?: unknown; always?: boolean | undefined; by: ApprovalBy; at: number }
/** What will change: a list of lines, a before / after text (shown as a line diff), or your own node. */
export type ApprovalChanges = readonly string[] | { before: string; after: string } | Node | (() => unknown);
/** Texts of an ActionApproval. */
export interface ActionApprovalLabels {
  approve?: string; deny?: string; always?: string; undo?: string;
  approved?: string; denied?: string; allowedAlways?: string; expired?: string; aborted?: string;
  /** The countdown line: `(seconds) => "Denied by itself in 12 s"`. */
  autoDeny?: (seconds: number) => string;
  changes?: string; params?: string; note?: string; notePlaceholder?: string;
  low?: string; medium?: string; high?: string;
}
/** Animations of the card: "rise" (default), "fade", your own `(el, phase) => …`, or `false`. */
export type ApprovalMotion = "rise" | "fade" | false | "none" | ((el: HTMLElement, phase: "enter" | "decide") => unknown);

export interface ActionApprovalProps {
  /** An agent's approval request `{ id, tool, title, input, danger, reason, signal }`; the props below win over its fields. @tr Bir ajanın onay isteği `{ id, tool, title, input, danger, reason, signal }`; aşağıdaki özellikler alanlarından önce gelir. */
  request?: ApprovalRequestLike | undefined;
  /** What the assistant wants to do, in words. @tr Asistanın yapmak istediği, sözcüklerle. */
  title?: MaybeFn<unknown>;
  /** The tool's name, shown in code type. @tr Aracın adı, kod yazısıyla gösterilir. */
  tool?: MaybeFn<string | undefined>;
  /** The icon; default by risk, `null` hides it. @tr İkon; varsayılan riske göre, `null` gizler. */
  icon?: IconProp;
  /** low · medium · high; default: high when `request.danger`, low when it is false, medium otherwise. @tr low · medium · high; varsayılan: `request.danger` ise high, false ise low, yoksa medium. */
  risk?: MaybeFn<ApprovalRisk | undefined>;
  /** Why the assistant wants it (a line under the title). @tr Asistanın bunu neden istediği (başlığın altında bir satır). */
  reason?: MaybeFn<unknown>;
  /** The parameters (default `request.input`); shown as JSON unless `changes` is given. @tr Parametreler (varsayılan `request.input`); `changes` verilmezse JSON olarak gösterilir. */
  input?: unknown;
  /** What will change: lines, `{ before, after }` (a line diff) or a node; `false` hides the preview. @tr Neyin değişeceği: satırlar, `{ before, after }` (satır farkı) ya da bir düğüm; `false` önizlemeyi gizler. */
  changes?: ApprovalChanges | false | undefined;
  /** The preview starts open (default true). @tr Önizleme açık başlar (varsayılan true). */
  previewOpen?: boolean | undefined;
  /** A warning line over the buttons (an Alert in the risk's tone). @tr Düğmelerin üstünde bir uyarı satırı (riskin tonunda bir Alert). */
  warning?: MaybeFn<unknown>;
  /** Parameters editable before approving: `true` (every text, number and yes / no field) or the keys. @tr Onaydan önce düzenlenebilen parametreler: `true` (her metin, sayı ve evet / hayır alanı) ya da anahtarlar. */
  editable?: boolean | readonly string[] | undefined;
  /** A field for a note to the assistant, sent with the decision (default false). @tr Asistana, kararla giden bir not alanı (varsayılan false). */
  note?: boolean | undefined;
  /** The "Always allow for this session" button (default true). @tr "Bu oturumda hep izin ver" düğmesi (varsayılan true). */
  allowAlways?: boolean | undefined;
  /** Seconds until it denies by itself (none by default); held while the pointer or the focus is on the card. @tr Kendiliğinden reddetmeye kalan saniye (varsayılan yok); işaretçi ya da odak karttayken bekler. */
  timeout?: number | undefined;
  /** Focus the first button when it appears (Deny for high risk, Approve otherwise); never while a text field has the focus. Default true. @tr Belirince ilk düğmeye odaklanır (yüksek riskte Reddet, yoksa Onayla); bir metin alanı odaktayken asla. Varsayılan true. */
  autoFocus?: boolean | undefined;
  /** A decision from outside (a restored chat): shows the receipt; `null` the open card. @tr Dışarıdan bir karar (geri yüklenen sohbet): makbuzu gösterir; `null` açık kartı. */
  decision?: MaybeFn<ApprovalDecision | null | undefined>;
  /** Called with the decision. @tr Kararla çağrılır. */
  onDecide?: Handler<[decision: ApprovalDecision]> | undefined;
  /** Adds Undo to the receipt; return `false` to keep the receipt, anything else opens the card again. @tr Makbuza Geri al ekler; makbuzu tutmak için `false` döndür, başka her şey kartı yeniden açar. */
  onUndo?: Handler<[decision: ApprovalDecision]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ActionApprovalLabels | undefined;
  /** Entrance and fold (default "rise"): "fade", your own `(el, phase) => …`, or `false`. @tr Giriş ve katlanma (varsayılan "rise"): "fade", kendi `(el, phase) => …` fonksiyonun ya da `false`. */
  motion?: ApprovalMotion | undefined;
  /** Extra classes on the card and the receipt. @tr Karta ve makbuza eklenen sınıflar. */
  class?: ClassProp;
  /** Other attributes (`id`, `data-*`) go to the root. */
  [attr: string]: unknown;
}

const RISK_TONE = { low: "success", medium: "warn", high: "danger" } as const;
const RISK_ICON = { low: zap, medium: shield, high: alertTriangle };

/** One line of a line diff. */
export interface DiffLine { op: "same" | "add" | "del"; text: string }
/** A line diff (longest common subsequence; texts up to a few hundred lines). */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before.split("\n"), b = after.split("\n"), n = a.length, m = b.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = a[i] === b[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push({ op: "same", text: a[i]! }); i++; j++; }
    else if (L[i + 1]![j]! >= L[i]![j + 1]!) out.push({ op: "del", text: a[i++]! });
    else out.push({ op: "add", text: b[j++]! });
  }
  while (i < n) out.push({ op: "del", text: a[i++]! });
  while (j < m) out.push({ op: "add", text: b[j++]! });
  return out;
}

const isNode = (x: unknown): x is Node => !!x && typeof x === "object" && typeof (x as Node).nodeType === "number";
const editableKeys = (input: unknown, e: boolean | readonly string[] | undefined): string[] => {
  if (!e || !input || typeof input !== "object" || Array.isArray(input)) return [];
  const keys = Object.keys(input).filter((k) => ["string", "number", "boolean"].includes(typeof (input as Record<string, unknown>)[k]));
  return e === true ? keys : keys.filter((k) => e.includes(k));
};

/**
 * `<ActionApproval request={req} onDecide={(d) => resolve(d)} />`,
 * `<ActionApproval title="Delete 3 files" tool="fs.delete" risk="high" changes={["a.txt", "b.txt"]} timeout={30} />`
 */
export function ActionApproval(props: ActionApprovalProps): () => unknown {
  const req = (): ApprovalRequestLike => props.request ?? {};
  const L = (): ActionApprovalLabels => props.labels ?? {};
  const risk = (): ApprovalRisk => val(props.risk) ?? (req().danger === true ? "high" : req().danger === false ? "low" : "medium");
  const riskText = (): string => { const r = risk(), l = L(); return r === "high" ? l.high ?? t`High risk` : r === "low" ? l.low ?? t`Low risk` : l.medium ?? t`Medium risk`; };
  const titleId = uid("m-approval"), reasonId = `${titleId}-why`;
  const startInput = props.input !== undefined ? props.input : req().input;
  const draft = signal<unknown>(startInput && typeof startInput === "object" && !Array.isArray(startInput) ? { ...(startInput as object) } : startInput);
  const note = signal("");
  const own = signal<ApprovalDecision | null>(null);
  const decided = (): ApprovalDecision | null => (props.decision !== undefined ? val(props.decision) ?? null : own());
  const moves = (): boolean => !still(props.motion);
  const animateIn = (el: HTMLElement, phase: "enter" | "decide"): void => {
    if (!moves()) return;
    const m = props.motion;
    if (typeof m === "function") { m(el, phase); return; }
    play(el, m === "fade" ? { opacity: [0, 1] } : { opacity: [0, 1], transform: [phase === "enter" ? "translateY(10px) scale(.98)" : "scale(.96)", "none"] }, { duration: phase === "enter" ? 320 : 260, easing: "expo" });
  };

  // ---- the countdown: seconds left, held while the pointer or the focus is on the card
  const total = props.timeout ?? 0;
  const left = signal(total);
  let held = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const tick = (): void => {
    timer = later(() => {
      if (decided()) return;
      if (!held) left.set(left.peek() - 1);
      if (left.peek() <= 0) decide(false, "timeout"); else tick();
    }, 1000);
  };

  function decide(ok: boolean, by: ApprovalBy): void {
    if (untrack(decided)) return;
    clearTimeout(timer);
    const d: ApprovalDecision = { ok, by, at: Date.now(), input: draft.peek() };
    const n = note.peek().trim();
    if (n) d.note = n;
    if (by === "always") d.always = true;
    own.set(d);
    props.onDecide?.(d);
  }
  // an agent's request that is cancelled closes the card as denied
  const sig = req().signal;
  if (sig) {
    if (sig.aborted) queueMicrotask(() => decide(false, "abort"));
    else { const off = on(sig, "abort", () => decide(false, "abort")); onCleanup(off); }
  }

  // ---- the open card
  let denyBtn: HTMLElement | null = null, approveBtn: HTMLElement | null = null;
  const card = untrack(() => {
    const preview = (): unknown => {
      const c = props.changes;
      if (c === false) return null;
      let body: unknown;
      if (c == null) {
        if (draft() === undefined) return null;
        body = h(JsonView, { value: draft, open: 2, label: () => L().changes ?? t`What will change` });
      } else if (typeof c === "function" || isNode(c)) body = typeof c === "function" ? (c as () => unknown)() : c;
      else if (Array.isArray(c)) body = h("ul", { class: "m-approval-list" }, (c as readonly string[]).map((x) => h("li", null, x)));
      else {
        const { before, after } = c as { before: string; after: string };
        body = h("div", { class: "m-approval-diff", role: "group", "aria-label": () => L().changes ?? t`What will change` },
          lineDiff(before, after).map((l) => h(l.op === "add" ? "ins" : l.op === "del" ? "del" : "div", { class: `m-approval-line is-${l.op}` },
            h("span", { class: "m-approval-sign", "aria-hidden": "true" }, l.op === "add" ? "+" : l.op === "del" ? "−" : " "), l.text || " ")));
      }
      return h(Disclosure, { class: "m-approval-preview", title: () => L().changes ?? t`What will change`, open: props.previewOpen ?? true }, body);
    };
    const keys = editableKeys(startInput, props.editable);
    const params = keys.length ? h("div", { class: "m-approval-params", role: "group", "aria-label": () => L().params ?? t`Parameters` },
      keys.map((k) => {
        const id = `${titleId}-p-${k}`;
        const get = (): unknown => (draft() as Record<string, unknown>)[k];
        const set = (v: unknown): void => { draft.set({ ...(draft.peek() as object), [k]: v }); };
        const v0 = (startInput as Record<string, unknown>)[k];
        // live `value` getters (bind:value's form): the control follows the draft and writes it back
        if (typeof v0 === "boolean") return h("div", { class: "m-approval-param" }, h(Toggle, { id, get value() { return !!get(); }, setValue: (v: boolean | null) => set(!!v), label: k }));
        return h("div", { class: "m-approval-param" },
          h("label", { class: "m-label m-approval-key", for: id }, k),
          typeof v0 === "number"
            ? h(NumberInput, { id, get value() { return get() as number; }, setValue: (v: number | null) => set(v ?? 0) })
            : h(TextInput, { id, get value() { return String(get() ?? ""); }, setValue: (v: string) => set(v) }));
      })) : null;
    const noteField = props.note ? h("div", { class: "m-approval-note" },
      h("label", { class: "m-label", for: `${titleId}-note` }, () => L().note ?? t`Note to the assistant`),
      h(TextInput, { id: `${titleId}-note`, value: note, get placeholder() { return L().notePlaceholder ?? t`Optional`; } })) : null;
    const countdown = total > 0 ? h("div", { class: "m-approval-timer" },
      h("span", { class: "m-approval-timer-bar", "aria-hidden": "true" }, h("i", { style: () => ({ transform: `scaleX(${Math.max(0, left()) / total})` }) })),
      h("span", { class: "m-approval-timer-text" }, () => (L().autoDeny ?? ((s: number) => t`Denied by itself in ${s} s`))(Math.max(0, left())))) : null;
    const deny = h(Button, { class: "m-approval-deny", variant: "secondary", size: "sm", onClick: () => decide(false, "deny") }, () => L().deny ?? t`Deny`) as HTMLElement;
    const always = props.allowAlways === false ? null : h(Button, { class: "m-approval-always", variant: "ghost", size: "sm", onClick: () => decide(true, "always") }, () => L().always ?? t`Always allow for this session`);
    const approve = h(Button, { class: "m-approval-approve", variant: () => (risk() === "high" ? "danger" : "primary"), size: "sm", onClick: () => decide(true, "approve") }, () => L().approve ?? t`Approve`) as HTMLElement;
    denyBtn = deny; approveBtn = approve;
    const ownIcon = props.icon;
    const title = h("span", { class: "m-approval-titlerow" },
      ownIcon !== null && ownIcon !== false ? h(IconTile, { class: "m-approval-icon", size: "sm", tone: () => RISK_TONE[risk()], icon: ownIcon }, () => icon(RISK_ICON[risk()], "m-icon")) : null,
      h("span", { class: "m-approval-heading" },
        h("span", { class: "m-approval-title", id: titleId }, () => val(props.title) ?? req().title ?? req().tool ?? ""),
        () => { const tool = val(props.tool) ?? req().tool; return tool ? h("code", { class: "m-approval-tool" }, tool) : null; }));
    const reason = (): unknown => val(props.reason) ?? req().reason;
    const el = h(Card, {
      ...rest(props, ["request", "title", "tool", "icon", "risk", "reason", "input", "changes", "previewOpen", "warning", "editable", "note", "allowAlways", "timeout", "autoFocus", "decision", "onDecide", "onUndo", "labels", "motion"]),
      class: () => cx("m-approval", `m-approval-${risk()}`, val(props.class)),
      role: "group", "aria-labelledby": titleId, "aria-describedby": () => (reason() != null ? reasonId : null),
      title,
      subtitle: () => { const r = reason(); return r == null ? null : h("span", { id: reasonId }, r); },
      actions: h(Badge, { class: "m-approval-risk", tone: () => RISK_TONE[risk()] }, riskText),
      footer: h("div", { class: "m-approval-foot" }, countdown, h("div", { class: "m-approval-buttons" }, deny, always, approve)),
      onPointerEnter: () => { held |= 1; }, onPointerLeave: () => { held &= ~1; },
      onFocusIn: () => { held |= 2; }, onFocusOut: (e: FocusEvent) => { if (!el.contains(e.relatedTarget as Node | null)) held &= ~2; },
    },
    preview(), params, noteField,
    () => { const w = val(props.warning); return w == null || w === false ? null : h(Alert, { class: "m-approval-warning", tone: risk() === "high" ? "danger" : "warn", role: "note" }, w); }) as HTMLElement;
    return el;
  });

  // ---- the receipt
  const receipt = (d: ApprovalDecision): Element => {
    const l = L();
    const what = d.by === "always" ? l.allowedAlways ?? t`Allowed for this session` : d.by === "timeout" ? l.expired ?? t`Denied (no answer)` : d.by === "abort" ? l.aborted ?? t`Cancelled` : d.ok ? l.approved ?? t`Approved` : l.denied ?? t`Denied`;
    const time = new Date(d.at);
    const el = h("div", { class: () => cx("m-approval-receipt", d.ok ? "is-ok" : "is-no", val(props.class)), role: "status" },
      h(CheckMark, { value: d.ok, variant: "soft", size: "sm", label: false }),
      h("span", { class: "m-approval-receipt-text" }, h("strong", null, what), " · ", () => val(props.title) ?? req().title ?? req().tool ?? ""),
      h("time", { class: "m-approval-time", datetime: time.toISOString() }, time.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })),
      props.onUndo && d.by !== "abort" ? h(Button, { class: "m-approval-undo", variant: "ghost", size: "sm", icon: undoIcon, onClick: async () => {
        const r = await props.onUndo!(d);
        if (r === false) return;
        own.set(null);
      } }, () => L().undo ?? t`Undo`) : null) as HTMLElement;
    animateIn(el, "decide");
    return el;
  };

  // enter, focus, countdown: once, when the card is first shown
  let first = true;
  return () => {
    const d = decided();
    if (d) return untrack(() => receipt(d));
    untrack(() => {
      if (first) {
        first = false;
        animateIn(card, "enter");
        if (total > 0) tick();
        if (props.autoFocus !== false) later(() => {
          const a = document.activeElement as HTMLElement | null;
          if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
          (risk() === "high" ? denyBtn : approveBtn)?.focus?.();
        }, 0);
      }
    });
    return card;
  };
}

/**
 * An agent's request as a card and a Promise of the decision: `const { view, decision } = approvalCard(req)`; draw
 * `view` (a component) where the conversation is and return `decision` from the agent's `approve(req)` hook.
 */
export function approvalCard(request: ApprovalRequestLike, props: Omit<ActionApprovalProps, "request"> = {}): { view: () => unknown; decision: Promise<ApprovalDecision> } {
  let resolve!: (d: ApprovalDecision) => void;
  const decision = new Promise<ApprovalDecision>((r) => { resolve = r; });
  const view = (): unknown => h(ActionApproval, { ...props, request, onDecide: (d: ApprovalDecision) => { (props.onDecide as Handler<[ApprovalDecision]> | undefined)?.(d); resolve(d); } });
  return { view, decision };
}
