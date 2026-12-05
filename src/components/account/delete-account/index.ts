// DeleteAccount (march/account): the danger zone of an account page. It says what will be deleted (a list) and what
// stays (records kept by law, then deleted), asks why (optional reason chips and feedback), offers "download your data
// first", and asks for a typed confirmation (the e-mail address or a word) before the danger button, which asks once
// more in a confirm dialog. Deleting is the app's hook; when it resolves, the account is in its grace period: "Your
// account will be deleted on 4 Jan", days left, and "Cancel deletion" (the undo hook) until then.
// UI only: nothing is deleted here. The grace state comes from the app (`scheduled`, live) or from what onDelete
// resolves (a date, or graceDays from the injected `now`).
import "./delete-account.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Button } from "../../actions/button/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { hourglass } from "../../../icons/glyphs/hourglass.ts";
import { download as downloadGlyph } from "../../../icons/glyphs/download.ts";
import type { IconProp } from "../../../icons/types.ts";
import { task, nowMs, msOf, daysLeft, dayText, swapIn, DAY_MS, type Clock, type When, type PrivacyMotion } from "../privacy-kit.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What onDelete receives. */
export interface DeleteRequest { reason: string | null; feedback: string }

/** Own texts (functions where a number or a date goes in). */
export interface DeleteAccountLabels {
  /** The heading (default "Delete your account"). */
  title?: string | undefined;
  /** The line under it (default "This deletes your account and everything in it. You can change your mind until the date we show you."). */
  lead?: string | undefined;
  /** Heading of the list (default "What will be deleted"). */
  deletes?: string | undefined;
  /** Heading of the retention note (default "What we keep"). */
  keeps?: string | undefined;
  /** The reason choice (default "Why are you leaving? (optional)"). */
  reason?: string | undefined;
  /** The feedback field (default "Anything we could have done better? (optional)"). */
  feedback?: string | undefined;
  /** The typed confirmation (default "Type DELETE to confirm"). */
  typeToConfirm?: ((word: string) => string) | undefined;
  /** The danger button (default "Delete my account"). */
  submit?: string | undefined;
  /** The confirm dialog: title, message and its button. */
  confirmTitle?: string | undefined;
  confirmMessage?: string | undefined;
  confirmOk?: string | undefined;
  /** The export link (default "Download your data first"). */
  exportFirst?: string | undefined;
  /** Grace state: the title (default "Your account will be deleted on 4 Jan"). */
  scheduled?: ((date: string) => string) | undefined;
  /** Grace state: days left (default "12 days left"). */
  daysLeft?: ((days: number) => string) | undefined;
  /** Grace state: the hint (default "Sign in and cancel any time before then to keep everything."). */
  graceHint?: string | undefined;
  /** The undo button (default "Cancel deletion"). */
  cancel?: string | undefined;
  /** Said when the deletion is cancelled (default "Deletion cancelled. Your account stays."). */
  cancelled?: string | undefined;
}

export interface DeleteAccountProps {
  /** What will be deleted: a list of texts or nodes (default a short general list). @tr Silinecekler: metin ya da düğüm listesi (varsayılan kısa genel liste). */
  deletes?: MaybeFn<readonly unknown[] | undefined>;
  /** What stays and why (records the law requires): a text or node; `false` hides it (default a general retention note). @tr Neyin kaldığı ve neden (yasanın istediği kayıtlar): metin ya da düğüm; `false` gizler (varsayılan genel saklama notu). */
  keeps?: unknown;
  /** Reasons to pick from (ChoicePicker: chips or a segmented row), `false` hides the choice (default five general reasons). @tr Seçilecek nedenler (ChoicePicker: çipler ya da segmentli satır), `false` gizler (varsayılan beş genel neden). */
  reasons?: readonly (string | { value: string; label: string })[] | false | undefined;
  /** The free feedback field (default true). @tr Serbest geri bildirim alanı (varsayılan true). */
  feedback?: boolean | undefined;
  /** What must be typed to enable the button: the e-mail address or a word (default "DELETE", translated); case does not matter. @tr Düğmeyi açmak için yazılması gereken: e-posta adresi ya da bir sözcük (varsayılan "DELETE", çevrilir); büyük küçük harf fark etmez. */
  confirmWith?: string | undefined;
  /** Ask once more in a confirm dialog after the button (default true). @tr Düğmeden sonra bir onay penceresinde bir kez daha sor (varsayılan true). */
  confirmDialog?: boolean | undefined;
  /** Deletes (schedules) the account: `({ reason, feedback }) => Promise<When | { deleteAt } | void>`; the resolved date starts the grace state. @tr Hesabı siler (zamanlar): `({ reason, feedback }) => Promise<When | { deleteAt } | void>`; dönen tarih bekleme durumunu başlatır. */
  onDelete?: ((request: DeleteRequest) => unknown) | undefined;
  /** When the account is already scheduled for deletion (from the app, live): shows the grace state. @tr Hesap silinmek üzere zamanlanmışsa ne zaman (uygulamadan, canlı): bekleme durumunu gösterir. */
  scheduled?: MaybeFn<When | null | undefined>;
  /** Days of the grace period when onDelete gives no date (default 30). @tr onDelete tarih vermediğinde bekleme süresi, gün (varsayılan 30). */
  graceDays?: number | undefined;
  /** Cancels a scheduled deletion (the "Cancel deletion" button); busy and error from its promise. @tr Zamanlanmış silmeyi iptal eder ("Silmeyi iptal et" düğmesi); meşgul ve hata sözünden. */
  onCancelDeletion?: (() => unknown) | undefined;
  /** "Download your data first": a link-button that calls this (shown when given). @tr "Önce verilerini indir": bunu çağıran bağlantı düğmesi (verilince görünür). */
  onExport?: (() => unknown) | undefined;
  /** The clock (`() => Date | ms`, default the real time): days left and the default date read it. @tr Saat (`() => Date | ms`, varsayılan gerçek zaman): kalan günler ve varsayılan tarih bunu okur. */
  now?: Clock | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: DeleteAccountLabels | undefined;
  /** Own icons: `warning` (the heading), `item` (list bullets), `grace` (the grace state), `export`; `false` hides one. @tr Kendi ikonların: `warning` (başlık), `item` (liste imleri), `grace` (bekleme durumu), `export`; `false` gizler. */
  icons?: { warning?: IconProp; item?: IconProp; grace?: IconProp; export?: IconProp } | undefined;
  /** How the grace state and the form come in: "rise" (default), "fade", "none" / false or `(el, state) => playback`. @tr Bekleme durumu ve formun gelişi: "rise" (varsayılan), "fade", "none" / false ya da `(el, state) => playback`. */
  motion?: MaybeFn<PrivacyMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const REASONS = (): { value: string; label: string }[] => [
  { value: "unused", label: t`I don't use it anymore` }, { value: "privacy", label: t`Privacy concerns` },
  { value: "price", label: t`Too expensive` }, { value: "other-service", label: t`I found another service` }, { value: "other", label: t`Something else` },
];
const DELETES = (): string[] => [t`Your profile, photo and settings`, t`Everything you created or uploaded`, t`Your messages and connections`, t`Your subscriptions and saved payment methods`];
const fold = (s: string): string => s.trim().toLocaleLowerCase();

/**
 * The danger zone: what goes, what stays, why, type-to-confirm, delete, then the grace period with "Cancel deletion".
 * `<DeleteAccount confirmWith={user.email} onDelete={(r) => api.scheduleDeletion(r)} scheduled={$deleteAt} onCancelDeletion={api.keepAccount} />`
 */
export function DeleteAccount(props: DeleteAccountProps): Element {
  const L = (): DeleteAccountLabels => props.labels ?? {};
  const now = (): number => nowMs(props.now);
  const own = signal<number | null>(null);
  const reason = signal<string | null>(null), feedback = signal(""), typed = signal("");
  const said = signal("");
  const deleting = task(), undoing = task();
  const ids = { confirm: uid("m-del-confirm"), reason: uid("m-del-reason") };

  const word = (): string => props.confirmWith ?? t`DELETE`;
  const matches = (): boolean => !!word() && fold(typed()) === fold(word());
  // the scheduled moment: the app's (live) or the one onDelete gave
  const deleteAt = computed(() => { const s = val(props.scheduled); const ms = s == null ? own() : msOf(s); return ms != null && Number.isFinite(ms) ? ms : null; });
  const grace = (): number => (props.graceDays ?? 30) * DAY_MS;

  const remove = async (): Promise<void> => {
    if (!matches() || deleting.busy.peek()) return;
    if (props.confirmDialog !== false) {
      const { confirm } = await import("../../overlays/dialog/index.ts");
      const ok = await confirm({ title: L().confirmTitle ?? t`Delete your account?`, message: L().confirmMessage ?? t`Your account will be deleted at the end of the grace period. Until then you can cancel.`, ok: L().confirmOk ?? t`Delete my account`, danger: true });
      if (!ok) return;
    }
    const r = await deleting.run(() => props.onDelete?.({ reason: reason.peek(), feedback: feedback.peek().trim() }));
    if (!r.ok) return;
    const v = r.value as { deleteAt?: When } | When | undefined;
    const ms = msOf(v && typeof v === "object" && !(v instanceof Date) ? v.deleteAt : (v as When | undefined));
    own.set(Number.isFinite(ms) ? ms : now() + grace());
    typed.set("");
  };
  const keep = async (): Promise<void> => {
    const r = await undoing.run(() => props.onCancelDeletion?.());
    if (!r.ok) return;
    own.set(null);
    said.set(L().cancelled ?? t`Deletion cancelled. Your account stays.`);
  };
  const exportLink = (): unknown => (props.onExport ? h(Button, { class: "m-del-export", variant: "link", icon: ownIcon(props.icons?.export, downloadGlyph, null), onClick: () => props.onExport?.() }, () => L().exportFirst ?? t`Download your data first`) : null);

  // the form: heading, export first, what goes, what stays, why, type to confirm, the danger button
  const form = (): unknown => {
    const reasons = props.reasons === false ? null : (props.reasons ?? REASONS()).map((r) => (typeof r === "string" ? { value: r, label: r } : r));
    const keeps = props.keeps === false ? null : props.keeps ?? t`Invoices and records the law requires us to keep stay for the legal period (usually 10 years), separate from your account, and are deleted after it.`;
    return h("div", { class: "m-del-form" },
      h("div", { class: "m-del-head" },
        ownIcon(props.icons?.warning, alertTriangle, "m-del-icon"),
        h("div", { class: "m-del-head-text" },
          h("h3", { class: "m-del-title" }, () => L().title ?? t`Delete your account`),
          h("p", { class: "m-del-lead" }, () => L().lead ?? t`This deletes your account and everything in it. You can change your mind until the date we show you.`),
          exportLink())),
      h("div", { class: "m-del-lists" },
        h("div", { class: "m-del-block" },
          h("h4", { class: "m-del-sub" }, () => L().deletes ?? t`What will be deleted`),
          h("ul", { class: "m-del-list", role: "list" }, () => (val(props.deletes) ?? DELETES()).map((x) => h("li", null, ownIcon(props.icons?.item, trash, "m-del-bullet"), h("span", null, x))))),
        keeps != null ? h("div", { class: "m-del-block m-del-keeps" }, h("h4", { class: "m-del-sub" }, () => L().keeps ?? t`What we keep`), h("p", null, keeps)) : null),
      reasons ? h("div", { class: "m-del-reason" },
        h("span", { class: "m-label", id: ids.reason }, () => L().reason ?? t`Why are you leaving? (optional)`),
        h(ChoicePicker, { labelledby: ids.reason, options: reasons, value: live(() => reason()), onChange: (v: unknown) => reason.set(v == null ? null : String(v)) })) : null,
      props.feedback === false ? null : h(Field, { label: () => L().feedback ?? t`Anything we could have done better? (optional)` },
        h(Textarea, { rows: 3, value: live(() => feedback()), onChange: (v: string) => feedback.set(v) })),
      h(Field, { id: ids.confirm, label: () => L().typeToConfirm?.(word()) ?? t`Type ${word()} to confirm` },
        h(TextInput, { id: ids.confirm, class: "m-del-type", autocomplete: "off", spellcheck: false, value: live(() => typed()), onChange: (v: string) => typed.set(v),
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void remove(); } } })),
      () => deleting.error() && h(Alert, { tone: "danger", class: "m-del-error" }, deleting.error()),
      h("div", { class: "m-del-actions" },
        h(Button, { variant: "danger", class: "m-del-submit", loading: () => deleting.busy(), disabled: () => !matches() || !props.onDelete, onClick: () => void remove() }, () => L().submit ?? t`Delete my account`)));
  };

  // the grace period: the date, days left (a bar that fills toward it) and the undo
  const graceView = (at: number): unknown => {
    const left = daysLeft(at, now()), total = Math.max(1, Math.round(grace() / DAY_MS));
    return h("div", { class: "m-del-grace", role: "status" },
      h("div", { class: "m-del-head" },
        ownIcon(props.icons?.grace, hourglass, "m-del-icon"),
        h("div", { class: "m-del-head-text" },
          h("h3", { class: "m-del-title" }, L().scheduled?.(dayText(at, now())) ?? t`Your account will be deleted on ${dayText(at, now())}`),
          h("p", { class: "m-del-left" }, L().daysLeft?.(left) ?? t("{n, plural, one {# day left} other {# days left}}", { n: left })),
          h("p", { class: "m-del-lead" }, () => L().graceHint ?? t`Sign in and cancel any time before then to keep everything.`))),
      h(Progress, { value: Math.min(total, Math.max(0, total - left)), max: total, size: "sm", tone: "danger", decorative: true }),
      () => undoing.error() && h(Alert, { tone: "danger" }, undoing.error()),
      h("div", { class: "m-del-actions" },
        props.onCancelDeletion ? h(Button, { variant: "primary", class: "m-del-undo", loading: () => undoing.busy(), onClick: () => void keep() }, () => L().cancel ?? t`Cancel deletion`) : null,
        exportLink()));
  };

  let body!: HTMLElement;
  const root = h("section", { class: () => cx("m-del", deleteAt() != null && "is-scheduled", val(props.class)), "aria-label": () => L().title ?? t`Delete your account` },
    body = h("div", { class: "m-del-body" }, () => { const at = deleteAt(); return untrack(() => (at != null ? graceView(at) : form())); }) as HTMLElement,
    h(LiveStatus, { visible: false, text: said })) as HTMLElement;

  let first = true;
  effect(() => { const on = deleteAt() != null; untrack(() => { if (first) { first = false; return; } swapIn(body.firstElementChild, props.motion, on ? "scheduled" : "form"); }); });
  return root;
}
