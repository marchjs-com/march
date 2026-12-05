// Popconfirm (march/confirm): a small confirm popover beside the button it guards ("Delete this comment?" Cancel /
// Delete), lighter than a dialog for an action on one row or one item. The trigger is the child (or `trigger`); the
// panel is a Popover, so placement, flip, the Portal layer, an outside press and Escape (both cancel) and focus moving
// in and back to the trigger come from it. Confirm runs `onConfirm`: a promise keeps the panel open and busy, then
// closes it, or shows the error and stays.
import "./popconfirm.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import type { Placement } from "../../../ui/popover.ts";
import { Popover, type PopoverReason } from "../../overlays/popover/index.ts";
import { Button } from "../../actions/button/index.ts";
import { confirmRun } from "../confirm-run.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { helpCircle } from "../../../icons/glyphs/helpCircle.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts; each default is the built-in (translated) text. */
export interface PopconfirmLabels {
  /** The question when `title` is not given (default "Are you sure?"). */
  title?: string | undefined;
  /** The confirm button (default "Confirm", "Delete" with tone danger). */
  confirm?: string | undefined;
  /** The cancel button (default "Cancel"). */
  cancel?: string | undefined;
  /** Before the error's message when `onConfirm` fails (default "Didn't work"); a function gets the error. */
  error?: string | ((error: unknown) => string) | undefined;
}

/** Why the popconfirm closed without confirming. */
export type PopconfirmCancel = "cancel" | "escape" | "outside";

export interface PopconfirmProps {
  /** The question ("Delete this comment?"). @tr Soru ("Bu yorum silinsin mi?"). */
  title?: MaybeFn<unknown>;
  /** A line under the question (what happens, what is lost). @tr Sorunun altında bir satır (ne olacağı, ne kaybolacağı). */
  description?: MaybeFn<unknown>;
  /** What opens it, when it is not the child: a node (Button, IconButton) or text (becomes a Button). @tr Çocuk değilse onu ne açar: bir düğüm (Button, IconButton) ya da metin (Button olur). */
  trigger?: unknown;
  /** Runs on Confirm; a returned promise keeps it open and busy, then closes it or shows the error. @tr Onayla'da çalışır; dönen promise paneli açık ve meşgul tutar, sonra kapatır ya da hatayı gösterir. */
  onConfirm?: (() => unknown) | undefined;
  /** Called when it closes without confirming: cancel, escape or outside. @tr Onaylamadan kapanınca çağrılır: cancel, escape ya da outside. */
  onCancel?: Handler<[why: PopconfirmCancel]> | undefined;
  /** Theme colour token: "danger" paints Confirm red, says "Delete" and focuses Cancel first (default "primary"). @tr Tema renk belirteci: "danger" Onayla'yı kırmızı yapar, "Sil" der ve önce İptal'e odaklanır (varsayılan "primary"). */
  tone?: MaybeFn<ColorToken | undefined>;
  /** Side of the panel (default "top"); it flips when there is no room. @tr Panelin yönü (varsayılan "top"); yer yoksa ters yöne geçer. */
  placement?: Placement | undefined;
  /** The icon before the question: true (default: ⚠ for danger, ? otherwise), false, or your own. @tr Sorunun önündeki ikon: true (varsayılan: danger için ⚠, değilse ?), false ya da kendi ikonun. */
  icon?: unknown;
  /** Which button gets focus when it opens (default: cancel for danger, confirm otherwise). @tr Açılınca hangi düğme odak alır (varsayılan: danger için cancel, değilse confirm). */
  focus?: "confirm" | "cancel" | undefined;
  /** Open state, controlled (`bind:open`). @tr Denetimli açık durumu (`bind:open`). */
  open?: MaybeFn<boolean | undefined>;
  /** Receives the new open state (the setter half of `bind:open`). @tr Yeni açık durumunu alır (`bind:open`'ın yazan yarısı). */
  setOpen?: ((open: boolean) => void) | undefined;
  /** The trigger does not open it. @tr Tetikleyici onu açmaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: PopconfirmLabels | undefined;
  /** Entrance of the panel: "scale" (default), "fade", "rise", "none" / false. @tr Panelin girişi: "scale" (varsayılan), "fade", "rise", "none" / false. */
  motion?: "scale" | "fade" | "rise" | "none" | false | undefined;
  /** Extra classes on the wrapper around the trigger. @tr Tetikleyicinin çevresindeki sarmalayıcıya eklenen sınıflar. */
  class?: ClassProp;
  /** Extra classes on the panel. @tr Panele eklenen sınıflar. */
  panelClass?: string | undefined;
  /** The trigger (a Button, an IconButton, text). @tr Tetikleyici (Button, IconButton, metin). */
  children?: unknown;
}

/**
 * `<Popconfirm tone="danger" title="Delete this comment?" description="Replies stay." onConfirm={() => api.remove(c.id)}>
 *   <IconButton icon="lucide:trash-2" label="Delete" /></Popconfirm>`
 */
export function Popconfirm(props: PopconfirmProps): Element {
  const job = confirmRun();
  const own = signal(false);
  const isOpen = (): boolean => (props.open !== undefined ? !!val(props.open) : own());
  const L = (): PopconfirmLabels => props.labels ?? {};
  const danger = (): boolean => val(props.tone) === "danger";
  const busy = (): boolean => job.state() === "busy";
  let confirmed = false, cancelWhy: PopconfirmCancel | null = null;
  const set = (on: boolean): void => {
    if (on === untrack(isOpen)) return;
    if (on && val(props.disabled)) return;
    if (props.open === undefined) own.set(on);
    props.setOpen?.(on);
  };
  const id = uid("m-popc");
  const onOpenChange = (on: boolean, why: PopoverReason): void => {
    if (on) { confirmed = false; job.reset(); set(true); return; }
    // a press outside or Escape while the hook runs does not leave it behind
    if (busy()) return;
    set(false);
    if (!confirmed) props.onCancel?.(cancelWhy ?? (why === "escape" ? "escape" : "outside"));
    cancelWhy = null;
  };

  const body = (close: (refocus?: boolean) => void): unknown => {
    const cancel = h(Button, { class: "m-popc-cancel", size: "sm", variant: "ghost", disabled: busy, onClick: () => { cancelWhy = "cancel"; close(true); } }, () => L().cancel ?? t`Cancel`) as HTMLElement;
    const ok = h(Button, {
      class: "m-popc-ok", size: "sm", variant: () => (danger() ? "danger" : "primary"), loading: busy,
      onClick: async () => {
        if (await job.run(props.onConfirm)) { confirmed = true; close(true); }
        else ok.focus();
      },
    }, () => L().confirm ?? (danger() ? t`Delete` : t`Confirm`)) as HTMLElement;
    // the first focus: Cancel for a destructive action (Enter must not delete by accident), Confirm otherwise
    queueMicrotask(() => ((props.focus ?? (danger() ? "cancel" : "confirm")) === "cancel" ? cancel : ok).focus());
    const mark = props.icon === false || props.icon === null ? null
      : h("span", { class: "m-popc-icon", "aria-hidden": "true" }, () => ownIcon(props.icon, danger() ? alertTriangle : helpCircle, null));
    const desc = val(props.description);
    return h("div", { class: "m-popc", "data-m-color": () => colorAttr(val(props.tone)) },
      h("div", { class: "m-popc-head" }, mark,
        h("div", { class: "m-popc-text" },
          h("p", { class: "m-popc-title" }, () => val(props.title) ?? L().title ?? t`Are you sure?`),
          desc != null ? h("p", { class: "m-popc-desc", id: `${id}-d` }, () => val(props.description)) : null)),
      () => {
        if (job.state() !== "error") return null;
        const e = L().error, head = typeof e === "function" ? e(job.error()) : e ?? t`Didn't work`, msg = errorText(job.error());
        return h("p", { class: "m-popc-error", role: "alert" }, msg ? `${head}: ${msg}` : head);
      },
      h("div", { class: "m-popc-actions" }, cancel, ok));
  };

  const m = props.motion;
  return h(Popover, {
    class: () => cx("m-popc-wrap", val(props.class)),
    panelClass: cx("m-popc-panel", props.panelClass),
    trigger: props.trigger ?? props.children,
    placement: props.placement ?? "top",
    open: isOpen, onOpenChange, autoFocus: false,
    motion: m === false ? "none" : m,
    role: "dialog", id,
    // the panel is named by the question (as text: Popover sets aria-label), described by the line under it
    label: () => { const x = val(props.title); return typeof x === "string" ? x : L().title ?? t`Are you sure?`; },
    panelProps: { "aria-describedby": props.description != null ? `${id}-d` : null },
    children: body,
  }) as Element;
}
